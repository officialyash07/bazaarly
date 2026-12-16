package com.bazaarly.bazaarlybackend.dto.user;

import com.bazaarly.bazaarlybackend.entities.enums.AddressType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record AddressRequest(

        @NotBlank(message = "Recipient name is required")
        @Size(min = 2, max = 120, message = "Recipient name must be between 2 and 120 characters")
        String recipientName,

        @NotBlank(message = "Phone number is required")
        @Pattern(regexp = "^[0-9+\\-\\s]{7,20}$", message = "Invalid phone number format")
        String phoneNumber,

        @NotBlank(message = "Address line 1 is required")
        @Size(max = 255)
        String addressLine1,

        @Size(max = 255)
        String addressLine2,

        @Size(max = 255)
        String landmark,

        @NotBlank(message = "City is required")
        @Size(max = 100)
        String city,

        @NotBlank(message = "State is required")
        @Size(max = 100)
        String state,

        @NotBlank(message = "Pincode is required")
        @Pattern(regexp = "^[0-9A-Za-z\\-\\s]{4,12}$", message = "Invalid postal/pin code")
        String pincode,

        @Size(max = 80)
        String country,

        AddressType addressType,

        Boolean isDefault
) {
}
