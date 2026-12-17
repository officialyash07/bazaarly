package com.bazaarly.bazaarlybackend.controllers;

import com.bazaarly.bazaarlybackend.services.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/webhooks")
@RequiredArgsConstructor
@Tag(name = "Webhooks", description = "External payment gateway webhook endpoints.")
public class StripeWebhookController {

    private final PaymentService paymentService;

    @PostMapping("/stripe")
    @Operation(summary = "Handle Stripe payment webhook events idempotently")
    public ResponseEntity<Map<String, Boolean>> handleStripeWebhook(
            @RequestBody String payload,
            @RequestHeader(value = "Stripe-Signature", required = false) String sigHeader
    ) {
        paymentService.handleStripeWebhook(payload, sigHeader);
        return ResponseEntity.ok(Map.of("received", true));
    }
}
