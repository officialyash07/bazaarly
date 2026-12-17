package com.bazaarly.bazaarlybackend.services;

import com.bazaarly.bazaarlybackend.config.AppProperties;
import com.bazaarly.bazaarlybackend.exceptions.ApiException;
import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class CloudinaryService {

    private static final long MAX_FILE_SIZE_BYTES = 5L * 1024 * 1024;
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg",
            "image/png",
            "image/webp"
    );
    private final Cloudinary cloudinary;
    private final AppProperties appProperties;

    public record UploadResult(String secureUrl, String publicId){}

    public UploadResult uploadImage(MultipartFile file, String folder){
        validateImageFile(file);

        if (isPlaceholderConfig()){
            log.warn("Cloudinary credentials are not configure; returning placeholder image URL for local development.");
            String mockId = folder + "/local_" + UUID.randomUUID();

            return new UploadResult("https://placehold.co/600x600/png?text=Bazaarly+Asset", mockId);
        }

        try {
            Map<?, ?> uploadResult = cloudinary.uploader().upload(
                    file.getBytes(),
                    ObjectUtils.asMap(
                            "folder", "bazaarly/" + folder,
                            "resource_type", "image",
                            "overwrite", true
                    )
            );
            String secureUrl = String.valueOf(uploadResult.get("secure_url"));
            String publicId = String.valueOf(uploadResult.get("public_id"));

            return new UploadResult(secureUrl, publicId);
        } catch (IOException | RuntimeException ex){
            log.error("Failed to upload image to Cloudinary folder {}: {}", folder, ex.getMessage(), ex);
            throw ApiException.badRequest("IMAGE_UPLOAD_FAILED", "Failed to upload image. Please try again.");
        }
    }

    public void deleteImage(String publicId){
        if (!StringUtils.hasText(publicId) || isPlaceholderConfig() || publicId.contains("/local_")){
            return;
        }

        try {
            cloudinary.uploader().destroy(publicId, ObjectUtils.emptyMap());
        } catch (IOException ex){
            log.warn("Failed to delete Cloudinary asset {}: {}", publicId, ex.getMessage());
        }
    }

    private void validateImageFile(MultipartFile file) {
        if (file == null || file.isEmpty()){
            throw ApiException.badRequest("EMPTY_FILE", "Please select an image file to upload.");
        }

        if (file.getSize() > MAX_FILE_SIZE_BYTES){
            throw ApiException.badRequest("FILE_TOO_LARGE", "Image file size must not exceed 5 MB.");
        }

        String contentType = file.getContentType();

        if (contentType == null || !ALLOWED_CONTENT_TYPES.contains(contentType.toLowerCase())){
            throw ApiException.badRequest("UNSUPPORTED_FILE_TYPE", "Only JPEG, PNG, and WebP images are supported.");
        }
    }

    private boolean isPlaceholderConfig(){
        String cloudName = appProperties.cloudinary().cloudName();
        String apiKey = appProperties.cloudinary().apiKey();
        return !StringUtils.hasText(cloudName)
                || cloudName.startsWith("your_")
                || cloudName.startsWith("placeholder")
                || !StringUtils.hasText(apiKey)
                || apiKey.startsWith("your_")
                || apiKey.startsWith("placeholder");
    }

}

















