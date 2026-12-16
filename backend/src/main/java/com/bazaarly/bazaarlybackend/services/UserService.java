package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.dto.user.*;
import com.bazaarly.bazaarlybackend.entities.User;
import com.bazaarly.bazaarlybackend.entities.UserAddress;
import com.bazaarly.bazaarlybackend.entities.enums.AddressType;
import com.bazaarly.bazaarlybackend.exceptions.ApiException;
import com.bazaarly.bazaarlybackend.repositories.RefreshTokenRepository;
import com.bazaarly.bazaarlybackend.repositories.UserAddressRepository;
import com.bazaarly.bazaarlybackend.repositories.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserService {

    private static final int MAX_ADDRESSES_PER_USER = 10;
    private final UserRepository userRepository;
    private final UserAddressRepository userAddressRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final CloudinaryService cloudinaryService;

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(UUID userId){
        User user = findUserOrThrow(userId);

        return UserProfileResponse.from(user);
    }

    @Transactional
    public UserProfileResponse updateProfile(UUID userId, UpdateProfileRequest request){
        User user = findUserOrThrow(userId);

        user.setFullName(request.fullName().trim());
        user.setPhoneNumber(StringUtils.hasText(request.phoneNumber()) ? request.phoneNumber().trim() : null);
        user.setDateOfBirth(request.dateOfBirth());
        user.setGender(request.gender());

        return UserProfileResponse.from(userRepository.save(user));
    }

    @Transactional
    public UserProfileResponse updateAvatar(UUID userId, MultipartFile file){
        User user = findUserOrThrow(userId);
        String previousPublicId = user.getAvatarPublicId();

        CloudinaryService.UploadResult upload = cloudinaryService.uploadImage(file, "avatars");
        user.setAvatarUrl(upload.secureUrl());
        user.setAvatarPublicId(upload.publicId());
        User savedUser = userRepository.save(user);

        if (StringUtils.hasText(previousPublicId)){
            cloudinaryService.deleteImage(previousPublicId);
        }

        return UserProfileResponse.from(savedUser);
    }

    @Transactional
    public void changePassword(UUID userId, ChangePasswordRequest request){
        User user = findUserOrThrow(userId);

        if (StringUtils.hasText(user.getPasswordHash())){
            if (!StringUtils.hasText(request.currentPassword()) || !passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())){
                throw ApiException.badRequest("INVALID_CURRENT_PASSWORD", "Current password is incorrect.");
            }

            if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())){
                throw ApiException.badRequest("SAME_PASSWORD", "New password must be different from current password.");
            }
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);

        refreshTokenRepository.revokeAllActiveByUserId(userId);
    }

//    Multi Address

    @Transactional(readOnly = true)
    public List<AddressResponse> listAddresses(UUID userId){
        return userAddressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(userId)
                .stream()
                .map(AddressResponse::from)
                .toList();
    }

    @Transactional
    public AddressResponse createAddress(UUID userId, AddressRequest request){
        User user = findUserOrThrow(userId);
        long existingCount = userAddressRepository.countByUserId(userId);

        if (existingCount >= MAX_ADDRESSES_PER_USER){
            throw ApiException.badRequest(
                    "ADDRESS_LIMIT_REACHED",
                    "You can save up to " + MAX_ADDRESSES_PER_USER + " shipping addresses."
            );
        }

        boolean shouldBeDefault = existingCount == 0 ||Boolean.TRUE.equals(request.isDefault());
        if (shouldBeDefault && existingCount > 0){
            userAddressRepository.clearDefaultForUser(userId);
        }

        UserAddress address = UserAddress.builder()
                .user(user)
                .recipientName(request.recipientName().trim())
                .phoneNumber(request.phoneNumber().trim())
                .addressLine1(request.addressLine1().trim())
                .addressLine2(StringUtils.hasText(request.addressLine2()) ? request.addressLine2().trim() : null)
                .landmark(StringUtils.hasText(request.landmark()) ? request.landmark().trim() : null)
                .city(request.city().trim())
                .state(request.state().trim())
                .pincode(request.pincode().trim())
                .country(StringUtils.hasText(request.country()) ? request.country().trim() : "India")
                .addressType(request.addressType() != null ? request.addressType() : AddressType.HOME)
                .isDefault(shouldBeDefault)
                .build();

        return AddressResponse.from(userAddressRepository.save(address));
    }

    @Transactional
    public AddressResponse updateAddress(UUID userId, UUID addressId, AddressRequest request){
        UserAddress address = userAddressRepository.findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> ApiException.notFound("ADDRESS_NOT_FOUND", "Shipping address not found."));

        if (Boolean.TRUE.equals(request.isDefault()) && !address.isDefault()){
            userAddressRepository.clearDefaultForUser(userId);
            address.setDefault(true);
        }

        address.setRecipientName(request.recipientName().trim());
        address.setPhoneNumber(request.phoneNumber().trim());
        address.setAddressLine1(request.addressLine1().trim());
        address.setAddressLine2(StringUtils.hasText(request.addressLine2()) ? request.addressLine2().trim() : null);
        address.setLandmark(StringUtils.hasText(request.landmark()) ? request.landmark().trim() : null);
        address.setCity(request.city().trim());
        address.setState(request.state().trim());
        address.setPincode(request.pincode().trim());

        if (StringUtils.hasText(request.country())){
            address.setCountry(request.country().trim());
        }

        if (request.addressType() != null){
            address.setAddressType(request.addressType());
        }

        return AddressResponse.from(userAddressRepository.save(address));
    }

    @Transactional
    public AddressResponse setDefaultAddress(UUID userId, UUID addressId){
        UserAddress target = userAddressRepository.findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> ApiException.notFound("ADDRESS_NOT_FOUND", "Shipping address not found."));

        if (!target.isDefault()){
            userAddressRepository.clearDefaultForUser(userId);
            target.setDefault(true);
            target = userAddressRepository.save(target);
        }

        return AddressResponse.from(target);
    }

    @Transactional
    public void deleteAddress(UUID userId, UUID addressId){
        UserAddress address = userAddressRepository.findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> ApiException.notFound("ADDRESS_NOT_FOUND", "Shipping address not found."));

        boolean wasDefault = address.isDefault();
        userAddressRepository.delete(address);
        userAddressRepository.flush();

        if (wasDefault){
            List<UserAddress> remaining = userAddressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(userId);

            if (!remaining.isEmpty()){
                UserAddress nextDefault = remaining.getFirst();
                nextDefault.setDefault(true);
                userAddressRepository.save(nextDefault);
            }
        }
    }

    private User findUserOrThrow(UUID userId){
        return userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("USER_NOT_FOUND", "User account not found."));
    }
}

























