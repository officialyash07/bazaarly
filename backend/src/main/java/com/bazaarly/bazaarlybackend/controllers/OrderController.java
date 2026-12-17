package com.bazaarly.bazaarlybackend.controllers;

import com.bazaarly.bazaarlybackend.dto.catalog.PageResponse;
import com.bazaarly.bazaarlybackend.dto.order.CancelOrderRequest;
import com.bazaarly.bazaarlybackend.dto.order.OrderResponse;
import com.bazaarly.bazaarlybackend.dto.order.OrderSummaryResponse;
import com.bazaarly.bazaarlybackend.dto.order.PlaceOrderRequest;
import com.bazaarly.bazaarlybackend.security.UserPrincipal;
import com.bazaarly.bazaarlybackend.services.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor
@Tag(name = "Orders", description = "Checkout, order history, order details, and cancellation.")
public class OrderController {

    private final OrderService orderService;

    @PostMapping
    @Operation(summary = "Place a new order from the current user's shopping cart")
    public ResponseEntity<OrderResponse> placeOrder(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody PlaceOrderRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(orderService.placeOrder(principal.getId(), request));
    }

    @GetMapping
    @Operation(summary = "Get paginated order history for the current user")
    public ResponseEntity<PageResponse<OrderSummaryResponse>> getUserOrders(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 50));
        return ResponseEntity.ok(orderService.getUserOrders(principal.getId(), pageable));
    }

    @GetMapping("/{orderNumber}")
    @Operation(summary = "Get details of a specific order by order number")
    public ResponseEntity<OrderResponse> getOrderByNumber(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String orderNumber
    ) {
        return ResponseEntity.ok(orderService.getOrderByNumber(principal.getId(), orderNumber));
    }

    @PostMapping("/{orderNumber}/cancel")
    @Operation(summary = "Cancel an eligible order and restore product stock")
    public ResponseEntity<OrderResponse> cancelOrder(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String orderNumber,
            @Valid @RequestBody(required = false) CancelOrderRequest request
    ) {
        String reason = request != null ? request.reason() : null;
        return ResponseEntity.ok(orderService.cancelOrder(principal.getId(), orderNumber, reason));
    }
}
