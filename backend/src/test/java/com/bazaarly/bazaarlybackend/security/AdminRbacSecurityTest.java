package com.bazaarly.bazaarlybackend.security;

import com.bazaarly.bazaarlybackend.entities.User;
import com.bazaarly.bazaarlybackend.entities.enums.UserRole;
import com.bazaarly.bazaarlybackend.repositories.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AdminRbacSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    private String bearerTokenForRole(UserRole role) {
        User user = userRepository.findAll().stream()
                .filter(u -> u.getRole() == role && u.isActive())
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("No active user found for role " + role));
        return "Bearer " + jwtTokenProvider.generateAccessToken(UserPrincipal.from(user));
    }

    @Test
    void adminDashboard_unauthenticated_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/admin/dashboard"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void adminDashboard_customerRole_returns403() throws Exception {
        mockMvc.perform(get("/api/v1/admin/dashboard")
                        .header("Authorization", bearerTokenForRole(UserRole.CUSTOMER)))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminDashboard_adminRole_returns200() throws Exception {
        mockMvc.perform(get("/api/v1/admin/dashboard")
                        .header("Authorization", bearerTokenForRole(UserRole.ADMIN)))
                .andExpect(status().isOk());
    }

    @Test
    void adminOrders_customerRole_returns403() throws Exception {
        mockMvc.perform(get("/api/v1/admin/orders")
                        .header("Authorization", bearerTokenForRole(UserRole.CUSTOMER)))
                .andExpect(status().isForbidden());
    }

    @Test
    void publicProductReviews_unauthenticated_isPermitted() throws Exception {
        mockMvc.perform(get("/api/v1/products/non-existent-slug/reviews"))
                .andExpect(status().isNotFound());
    }

    @Test
    void stripeWebhook_unauthenticated_isPermitted() throws Exception {
        mockMvc.perform(post("/api/v1/webhooks/stripe")
                        .content("{\"type\":\"payment_intent.succeeded\",\"data\":{\"object\":{\"id\":\"pi_unknown\"}}}")
                        .contentType("application/json"))
                .andExpect(status().isOk());
    }
}
