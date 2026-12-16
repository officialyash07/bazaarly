package com.bazaarly.bazaarlybackend.config;

import com.cloudinary.Cloudinary;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.Map;

@Configuration
public class CloudinaryConfig {

    @Bean
    public Cloudinary cloudinary(AppProperties appProperties){
        return new Cloudinary(Map.of(
                "cloud_name", appProperties.cloudinary().cloudName(),
                "api_key", appProperties.cloudinary().apiKey(),
                "api_secret", appProperties.cloudinary().apiSecret(),
                "secure", true
        ));
    }
}
