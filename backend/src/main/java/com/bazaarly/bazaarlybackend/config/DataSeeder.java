package com.bazaarly.bazaarlybackend.config;

import com.bazaarly.bazaarlybackend.entities.*;
import com.bazaarly.bazaarlybackend.entities.enums.AddressType;
import com.bazaarly.bazaarlybackend.entities.enums.AuthProvider;
import com.bazaarly.bazaarlybackend.entities.enums.DiscountType;
import com.bazaarly.bazaarlybackend.entities.enums.UserRole;
import com.bazaarly.bazaarlybackend.repositories.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final UserAddressRepository userAddressRepository;
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final CouponRepository couponRepository;
    private final PasswordEncoder passwordEncoder;
    private final AppProperties appProperties;

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        seedUsersAndAddresses();
        seedCatalogAndCoupons();
    }

    private void seedUsersAndAddresses() {
        AppProperties.Admin adminConfig = appProperties.admin();
        if (adminConfig != null
                && StringUtils.hasText(adminConfig.email())
                && StringUtils.hasText(adminConfig.password())) {
            String adminEmail = adminConfig.email().trim();
            String adminFullName = StringUtils.hasText(adminConfig.fullName())
                    ? adminConfig.fullName().trim()
                    : "Bazaarly Admin";

            if (!userRepository.existsByEmailIgnoreCase(adminEmail)){
                User admin = User.builder()
                        .fullName(adminFullName)
                        .email(adminEmail)
                        .passwordHash(passwordEncoder.encode(adminConfig.password()))
                        .phoneNumber("+919000000001")
                        .authProvider(AuthProvider.LOCAL)
                        .role(UserRole.ADMIN)
                        .isActive(true)
                        .build();

                userRepository.save(admin);
                log.info("Seeded default ADMIN user: {}", adminEmail);
            }
        } else {
            log.warn("Skipping ADMIN user seed because ADMIN_EMAIL or ADMIN_PASSWORD is not configured.");
        }

        if (!userRepository.existsByEmailIgnoreCase("demo@bazaarly.com")){
            User customer = userRepository.save(User.builder()
                            .fullName("Rohan Verma")
                            .email("demo@bazaarly.com")
                            .passwordHash(passwordEncoder.encode("Demo@1234"))
                            .phoneNumber("+919876456736")
                            .authProvider(AuthProvider.LOCAL)
                            .role(UserRole.CUSTOMER)
                            .isActive(true)
                            .build()
            );

            userAddressRepository.saveAll(List.of(
                    UserAddress.builder()
                            .user(customer)
                            .recipientName("Rohan Verma")
                            .phoneNumber("+919826012345")
                            .addressLine1("402 Silver Oak Residency, Vijay Nagar")
                            .landmark("Near C21 Mall")
                            .city("Indore")
                            .state("Madhya Pradesh")
                            .pincode("452010")
                            .country("India")
                            .addressType(AddressType.HOME)
                            .isDefault(true)
                            .build(),
                    UserAddress.builder()
                            .user(customer)
                            .recipientName("Rohan Verma")
                            .phoneNumber("+919826012345")
                            .addressLine1("Tower B, 6th Floor, Crystal IT Park")
                            .city("Indore")
                            .state("Madhya Pradesh")
                            .pincode("452014")
                            .country("India")
                            .addressType(AddressType.WORK)
                            .isDefault(false)
                            .build()
            ));
            log.info("Seeded default CUSTOMER user: demo@bazaarly.com");
        }
    }

    private void seedCatalogAndCoupons() {
        if (categoryRepository.count() > 0) {
            return;
        }

        Category electronics = categoryRepository.save(Category.builder()
                .name("Electronics & Audio")
                .slug("electronics-audio")
                .description("Flagship headphones, smartwatches, and everyday tech essentials.")
                .imageUrl("https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800")
                .isActive(true)
                .build());

        Category fashion = categoryRepository.save(Category.builder()
                .name("Apparel & Footwear")
                .slug("apparel-footwear")
                .description("Modern streetwear, everyday denim, and performance sneakers.")
                .imageUrl("https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800")
                .isActive(true)
                .build());

        Category homeLiving = categoryRepository.save(Category.builder()
                .name("Home & Living")
                .slug("home-living")
                .description("Minimalist lighting, ceramicware, and ergonomic workspace gear.")
                .imageUrl("https://images.unsplash.com/photo-1513694203232-719a280e022f?w=800")
                .isActive(true)
                .build());

        Category beauty = categoryRepository.save(Category.builder()
                .name("Skincare & Grooming")
                .slug("skincare-grooming")
                .description("Botanical serums, daily SPF, and clean grooming kits.")
                .imageUrl("https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=800")
                .isActive(true)
                .build());

        Category fitness = categoryRepository.save(Category.builder()
                .name("Fitness & Outdoors")
                .slug("fitness-outdoors")
                .description("Insulated hydration, yoga essentials, and travel backpacks.")
                .imageUrl("https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=800")
                .isActive(true)
                .build());

        List<Product> products = List.of(
                buildProduct(electronics,
                        "BZ-EL-101",
                        "Sony WH-1000XM5 Wireless ANC Headphones",
                        "sony-wh-1000xm5-wireless-anc-headphones",
                        "Sony",
                        "Industry-leading noise cancellation with dual processors, 30-hour battery life, and crystal-clear hands-free calling.",
                        "29990.00",
                        "16.67",
                        24,
                        "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800",
                        "4.85",
                        142),
                buildProduct(electronics,
                        "BZ-EL-102",
                        "Keychron K2 Pro Mechanical Keyboard",
                        "keychron-k2-pro-mechanical-keyboard",
                        "Keychron",
                        "75% layout wireless mechanical keyboard with QMK/VIA customizability, hot-swappable tactile switches, and PBT keycaps.",
                        "11499.00",
                        "13.04",
                        18,
                        "https://images.unsplash.com/photo-1595225476474-87563907a212?w=800",
                        "4.78",
                        89),
                buildProduct(electronics,
                        "BZ-EL-103",
                        "Apple Watch Series 10 GPS 42mm",
                        "apple-watch-series-10-gps-42mm",
                        "Apple",
                        "Ultra-thin aluminum case with wide-angle OLED display, advanced fitness sensors, and fast charging.",
                        "46900.00",
                        "6.40",
                        12,
                        "https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=800",
                        "4.90",
                        210),
                buildProduct(fashion,
                        "BZ-FA-201",
                        "Nike Air Zoom Pegasus 41 Running Shoes",
                        "nike-air-zoom-pegasus-41-running-shoes",
                        "Nike",
                        "Responsive ReactX foam midsole paired with dual Air Zoom units for energized daily road running.",
                        "11895.00",
                        "15.00",
                        35,
                        "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800",
                        "4.72",
                        96),
                buildProduct(fashion,
                        "BZ-FA-202",
                        "Levi's 511 Slim Fit Stretch Denim",
                        "levis-511-slim-fit-stretch-denim",
                        "Levi's",
                        "Classic slim silhouette woven with organic cotton and added stretch for all-day comfort.",
                        "4299.00",
                        "20.00",
                        40,
                        "https://images.unsplash.com/photo-1542272604-787c3835535d?w=800",
                        "4.55",
                        64),
                buildProduct(fashion,
                        "BZ-FA-203",
                        "Minimalist Merino Wool Crewneck Sweater",
                        "minimalist-merino-wool-crewneck-sweater",
                        "Bazaarly Studio",
                        "Breathable 100% extrafine merino wool knit tailored for effortless layering across seasons.",
                        "3499.00",
                        "10.00",
                        4,
                        "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=800",
                        "4.68",
                        38),
                buildProduct(homeLiving,
                        "BZ-HL-301",
                        "Nordic Matte Brass Architect Desk Lamp",
                        "nordic-matte-brass-architect-desk-lamp",
                        "Lumina",
                        "Stepless dimming warm-to-cool LED task lamp with weighted solid aluminum base and USB-C port.",
                        "4999.00",
                        "20.00",
                        15,
                        "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800",
                        "4.64",
                        51),
                buildProduct(homeLiving,
                        "BZ-HL-302",
                        "Artisan Stoneware Pour-Over Coffee Set",
                        "artisan-stoneware-pour-over-coffee-set",
                        "Kinto Craft",
                        "Hand-glazed ribbed ceramic dripper and 600ml server engineered for balanced extraction.",
                        "2899.00",
                        "15.00",
                        22,
                        "https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=800",
                        "4.82",
                        77),
                buildProduct(beauty,
                        "BZ-BT-401",
                        "10% Niacinamide + Zinc Daily Balancing Serum",
                        "10-niacinamide-zinc-daily-balancing-serum",
                        "DermaPure",
                        "Fragrance-free clinical formula that refines pores, strengthens skin barrier, and controls excess sebum.",
                        "899.00",
                        "15.00",
                        60,
                        "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=800",
                        "4.75",
                        183),
                buildProduct(beauty,
                        "BZ-BT-402",
                        "Ultra-Light Invisible Gel Sunscreen SPF 50 PA++++",
                        "ultra-light-invisible-gel-sunscreen-spf-50",
                        "DermaPure",
                        "Zero white-cast broad-spectrum UV protection enriched with hyaluronic acid and centella.",
                        "749.00",
                        "10.00",
                        3,
                        "https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=800",
                        "4.88",
                        245),
                buildProduct(fitness,
                        "BZ-FT-501",
                        "HydroFlask 32oz Insulated Stainless Steel Bottle",
                        "hydroflask-32oz-insulated-stainless-steel-bottle",
                        "HydroFlask",
                        "TempShield double-wall vacuum insulation keeps beverages ice-cold for 24 hours with leakproof Flex Cap.",
                        "3299.00",
                        "12.00",
                        28,
                        "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=800",
                        "4.81",
                        119),
                buildProduct(fitness,
                        "BZ-FT-502",
                        "Nomad 28L Weatherproof Everyday Carry Backpack",
                        "nomad-28l-weatherproof-everyday-carry-backpack",
                        "PeakGear",
                        "Ballistic recycled nylon shell with suspended 16-inch laptop vault, YKK AquaGuard zippers, and luggage pass-through.",
                        "8499.00",
                        "18.00",
                        14,
                        "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800",
                        "4.79",
                        73)
        );

        productRepository.saveAll(products);

        if (couponRepository.count() == 0) {
            couponRepository.saveAll(List.of(
                    Coupon.builder()
                            .code("WELCOME10")
                            .description("10% off your first Bazaarly order above ₹1,500 (up to ₹1,000 discount)")
                            .discountType(DiscountType.PERCENTAGE)
                            .discountValue(new BigDecimal("10.00"))
                            .minOrderAmount(new BigDecimal("1500.00"))
                            .maxDiscountAmount(new BigDecimal("1000.00"))
                            .usageLimit(500)
                            .validFrom(Instant.now().minus(1, ChronoUnit.DAYS))
                            .validUntil(Instant.now().plus(180, ChronoUnit.DAYS))
                            .isActive(true)
                            .build(),
                    Coupon.builder()
                            .code("BAZAAR500")
                            .description("Flat ₹500 off on orders above ₹4,999")
                            .discountType(DiscountType.FIXED_AMOUNT)
                            .discountValue(new BigDecimal("500.00"))
                            .minOrderAmount(new BigDecimal("4999.00"))
                            .usageLimit(250)
                            .validFrom(Instant.now().minus(1, ChronoUnit.DAYS))
                            .validUntil(Instant.now().plus(90, ChronoUnit.DAYS))
                            .isActive(true)
                            .build()
            ));
        }
        log.info("Seeded 5 categories, 12 products, and 2 active promo coupons.");
    }

    private Product buildProduct(
            Category category,
            String sku,
            String title,
            String slug,
            String brand,
            String description,
            String priceStr,
            String discountPctStr,
            int stock,
            String thumbnailUrl,
            String ratingStr,
            int reviewCount
    ){
        BigDecimal price = new BigDecimal(priceStr);
        BigDecimal discountPct = new BigDecimal(discountPctStr);
        BigDecimal discountAmount = price.multiply(discountPct)
                .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        BigDecimal discountedPrice = price.subtract(discountAmount).max(BigDecimal.ZERO);

        return Product.builder()
                .category(category)
                .sku(sku)
                .title(title)
                .slug(slug)
                .brand(brand)
                .description(description)
                .price(price)
                .discountedPercentage(discountPct)
                .discountedPrice(discountedPrice)
                .stockQuantity(stock)
                .lowStockThreshold(5)
                .thumbnailUrl(thumbnailUrl)
                .averageRating(new BigDecimal(ratingStr))
                .reviewCount(reviewCount)
                .isActive(true)
                .build();
    }
}





















