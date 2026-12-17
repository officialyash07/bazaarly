package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.config.AppProperties;
import com.bazaarly.bazaarlybackend.entities.Order;
import com.bazaarly.bazaarlybackend.entities.OrderItem;
import com.bazaarly.bazaarlybackend.entities.enums.OrderStatus;
import com.bazaarly.bazaarlybackend.entities.enums.PaymentStatus;
import com.bazaarly.bazaarlybackend.exceptions.ApiException;
import com.bazaarly.bazaarlybackend.repositories.OrderRepository;
import com.bazaarly.bazaarlybackend.repositories.ProductRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentService {

    private static final String STRIPE_API_URL = "https://api.stripe.com/v1/payment_intents";
    private static final String PLACEHOLDER_SECRET = "sk_test_placeholder";
    private static final String PLACEHOLDER_WEBHOOK_SECRET = "whsec_placeholder";

    private final AppProperties appProperties;
    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final ObjectMapper objectMapper;

    public record PaymentIntentResult(String paymentIntentId, String clientSecret) {}

    public PaymentIntentResult createPaymentIntent(Order order) {
        String secretKey = appProperties.stripe() != null ? appProperties.stripe().secretKey() : null;
        if (secretKey == null || secretKey.isBlank() || secretKey.startsWith(PLACEHOLDER_SECRET)) {
            log.warn("Stripe secret key is a placeholder; generating local dev PaymentIntent for order {}",
                    order.getOrderNumber());
            String devId = "pi_dev_" + UUID.randomUUID().toString().replace("-", "");
            String devSecret = devId + "_secret_" + UUID.randomUUID().toString().replace("-", "");
            return new PaymentIntentResult(devId, devSecret);
        }

        long amountInMinorUnits = order.getTotalAmount()
                .multiply(BigDecimal.valueOf(100))
                .longValueExact();

        MultiValueMap<String, String> formData = new LinkedMultiValueMap<>();
        formData.add("amount", String.valueOf(amountInMinorUnits));
        formData.add("currency", "inr");
        formData.add("metadata[order_number]", order.getOrderNumber());
        formData.add("automatic_payment_methods[enabled]", "true");

        try {
            RestClient restClient = RestClient.create();
            String responseBody = restClient.post()
                    .uri(STRIPE_API_URL)
                    .header("Authorization", "Bearer " + secretKey)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(formData)
                    .retrieve()
                    .body(String.class);

            JsonNode json = objectMapper.readTree(responseBody);
            String paymentIntentId = json.path("id").asString("");
            String clientSecret = json.path("client_secret").asString("");
            if (paymentIntentId.isBlank() || clientSecret.isBlank()) {
                throw ApiException.badRequest("STRIPE_ERROR", "Failed to create Stripe PaymentIntent.");
            }
            return new PaymentIntentResult(paymentIntentId, clientSecret);
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Stripe PaymentIntent creation failed for order {}: {}", order.getOrderNumber(), ex.getMessage());
            throw ApiException.badRequest("STRIPE_ERROR", "Unable to initiate Stripe payment: " + ex.getMessage());
        }
    }

    @Transactional
    public void handleStripeWebhook(String payload, String sigHeader) {
        verifyStripeSignature(payload, sigHeader);

        JsonNode root;
        try {
            root = objectMapper.readTree(payload);
        } catch (Exception ex) {
            throw ApiException.badRequest("INVALID_WEBHOOK_PAYLOAD", "Malformed JSON webhook payload.");
        }

        String eventType = root.path("type").asString("");
        JsonNode dataObject = root.path("data").path("object");
        String paymentIntentId = dataObject.path("id").asString("");

        if (paymentIntentId.isBlank()) {
            log.debug("Ignoring Stripe webhook event {} with no payment intent id", eventType);
            return;
        }

        Optional<Order> orderOpt = orderRepository.findWithItemsByPaymentIntentId(paymentIntentId);
        if (orderOpt.isEmpty()) {
            log.warn("Received Stripe webhook {} for unknown paymentIntentId {}", eventType, paymentIntentId);
            return;
        }

        Order order = orderOpt.get();
        switch (eventType) {
            case "payment_intent.succeeded" -> handlePaymentSucceeded(order);
            case "payment_intent.payment_failed", "payment_intent.canceled" -> handlePaymentFailed(order);
            default -> log.debug("Unhandled Stripe webhook event type: {}", eventType);
        }
    }

    public void verifyStripeSignature(String payload, String sigHeader) {
        String webhookSecret = appProperties.stripe() != null ? appProperties.stripe().webhookSecret() : null;
        boolean isPlaceholder = webhookSecret == null || webhookSecret.isBlank() || PLACEHOLDER_WEBHOOK_SECRET.equals(webhookSecret);

        if (sigHeader == null || sigHeader.isBlank()) {
            if (isPlaceholder) {
                log.warn("Stripe webhook secret is a placeholder and Stripe-Signature header is missing; skipping verification in dev mode.");
                return;
            }
            throw ApiException.badRequest("INVALID_STRIPE_SIGNATURE", "Missing Stripe-Signature header.");
        }

        String timestamp = null;
        List<String> v1Signatures = new ArrayList<>();
        for (String part : sigHeader.split(",")) {
            String[] kv = part.trim().split("=", 2);
            if (kv.length == 2) {
                if ("t".equals(kv[0])) {
                    timestamp = kv[1];
                } else if ("v1".equals(kv[0])) {
                    v1Signatures.add(kv[1]);
                }
            }
        }

        if (timestamp == null || v1Signatures.isEmpty()) {
            throw ApiException.badRequest("INVALID_STRIPE_SIGNATURE", "Malformed Stripe-Signature header.");
        }

        String effectiveSecret = webhookSecret != null ? webhookSecret : PLACEHOLDER_WEBHOOK_SECRET;
        String signedPayload = timestamp + "." + payload;
        String expectedSig = computeHmacSha256Hex(effectiveSecret, signedPayload);

        byte[] expectedBytes = expectedSig.getBytes(StandardCharsets.UTF_8);
        boolean matches = v1Signatures.stream().anyMatch(sig ->
                MessageDigest.isEqual(expectedBytes, sig.getBytes(StandardCharsets.UTF_8))
        );
        if (!matches) {
            throw ApiException.badRequest("INVALID_STRIPE_SIGNATURE", "Stripe webhook signature verification failed.");
        }
    }

    private void handlePaymentSucceeded(Order order) {
        if (order.getPaymentStatus() == PaymentStatus.PAID) {
            return;
        }
        order.setPaymentStatus(PaymentStatus.PAID);
        if (order.getOrderStatus() == OrderStatus.PENDING_PAYMENT) {
            order.setOrderStatus(OrderStatus.CONFIRMED);
        }
        orderRepository.save(order);
        log.info("Marked order {} as PAID / {}", order.getOrderNumber(), order.getOrderStatus());
    }

    private void handlePaymentFailed(Order order) {
        if (order.getPaymentStatus() == PaymentStatus.FAILED || order.getOrderStatus() == OrderStatus.CANCELLED) {
            return;
        }
        order.setPaymentStatus(PaymentStatus.FAILED);
        if (order.getOrderStatus() == OrderStatus.PENDING_PAYMENT) {
            order.setOrderStatus(OrderStatus.CANCELLED);
            order.setCancellationReason("Payment failed or expired.");
            for (OrderItem item : order.getItems()) {
                productRepository.restoreStock(item.getProduct().getId(), item.getQuantity());
            }
        }
        orderRepository.save(order);
        log.info("Marked order {} as FAILED / {}", order.getOrderNumber(), order.getOrderStatus());
    }

    private String computeHmacSha256Hex(String secret, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] hash = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to compute HMAC-SHA256", ex);
        }
    }
}
