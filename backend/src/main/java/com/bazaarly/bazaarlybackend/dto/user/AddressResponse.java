package com.bazaarly.bazaarlybackend.dto.user;

import com.bazaarly.bazaarlybackend.entities.UserAddress;
import com.bazaarly.bazaarlybackend.entities.enums.AddressType;

import java.time.Instant;
import java.util.UUID;

public record AddressResponse(
        UUID id,
        String recipientName,
        String phoneNumber,
        String addressLine1,
        String addressLine2,
        String landmark,
        String city,
        String state,
        String pincode,
        String country,
        AddressType addressType,
        boolean isDefault,
        Instant updatedAt
) {
    public static AddressResponse from(UserAddress address){
        return new AddressResponse(
                address.getId(),
                address.getRecipientName(),
                address.getPhoneNumber(),
                address.getAddressLine1(),
                address.getAddressLine2(),
                address.getLandmark(),
                address.getCity(),
                address.getState(),
                address.getPincode(),
                address.getCountry(),
                address.getAddressType(),
                address.isDefault(),
                address.getUpdatedAt()
        );
    }
}
