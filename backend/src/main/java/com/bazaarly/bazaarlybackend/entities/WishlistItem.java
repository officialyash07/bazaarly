package com.bazaarly.bazaarlybackend.entities;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "wishlist_items", uniqueConstraints = @UniqueConstraint(
        name = "uq_wishlist_user_product", columnNames = {"user_id", "product_id"}
))
public class WishlistItem extends BaseCreatedEntity{

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;
}





















