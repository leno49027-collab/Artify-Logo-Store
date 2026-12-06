-- Artify - Digital Art and Logo Marketplace
-- Complete MySQL Database Schema for XAMPP / phpMyAdmin
-- Import this file into phpMyAdmin (http://localhost/phpmyadmin)

CREATE DATABASE IF NOT EXISTS `artify_marketplace`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `artify_marketplace`;

-- 1. Users Table (Customers and Admin)
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  `phone` VARCHAR(30) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Categories Table
CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  `description` VARCHAR(255) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_categories_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Products Table
CREATE TABLE IF NOT EXISTS `products` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category_id` INT UNSIGNED NOT NULL,
  `admin_id` INT UNSIGNED DEFAULT NULL,
  `name` VARCHAR(180) NOT NULL,
  `description` TEXT NOT NULL,
  `price` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `image_path` VARCHAR(255) NOT NULL,
  `file_format` VARCHAR(80) NOT NULL DEFAULT 'PNG, SVG, AI, PDF',
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_products_category` (`category_id`),
  KEY `idx_products_featured` (`is_featured`),
  CONSTRAINT `fk_products_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_products_admin`
    FOREIGN KEY (`admin_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Shopping Cart Table
CREATE TABLE IF NOT EXISTS `cart` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED DEFAULT NULL,
  `session_token` VARCHAR(128) DEFAULT NULL,
  `product_id` INT UNSIGNED NOT NULL,
  `quantity` INT UNSIGNED NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cart_user` (`user_id`),
  KEY `idx_cart_session` (`session_token`),
  KEY `idx_cart_product` (`product_id`),
  CONSTRAINT `fk_cart_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_cart_product`
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Orders Table
CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_number` VARCHAR(40) NOT NULL,
  `user_id` INT UNSIGNED DEFAULT NULL,
  `customer_name` VARCHAR(120) NOT NULL,
  `customer_email` VARCHAR(160) NOT NULL,
  `customer_phone` VARCHAR(30) NOT NULL,
  `billing_notes` TEXT DEFAULT NULL,
  `total_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `payment_method` ENUM('jazzcash_sandbox', 'manual_invoice') NOT NULL DEFAULT 'jazzcash_sandbox',
  `order_status` ENUM('pending', 'confirmed', 'completed', 'cancelled') NOT NULL DEFAULT 'confirmed',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_order_number` (`order_number`),
  KEY `idx_orders_user` (`user_id`),
  CONSTRAINT `fk_orders_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Order Items Table
CREATE TABLE IF NOT EXISTS `order_items` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT UNSIGNED NOT NULL,
  `product_id` INT UNSIGNED DEFAULT NULL,
  `product_name` VARCHAR(180) NOT NULL,
  `unit_price` DECIMAL(10, 2) NOT NULL,
  `quantity` INT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `idx_order_items_order` (`order_id`),
  KEY `idx_order_items_product` (`product_id`),
  CONSTRAINT `fk_order_items_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_order_items_product`
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Payments Table
CREATE TABLE IF NOT EXISTS `payments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` INT UNSIGNED NOT NULL,
  `gateway` VARCHAR(60) NOT NULL DEFAULT 'JazzCash Sandbox Demo',
  `transaction_ref` VARCHAR(100) NOT NULL,
  `amount` DECIMAL(10, 2) NOT NULL,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'PKR',
  `payment_mode` ENUM('sandbox_demo', 'live_verified') NOT NULL DEFAULT 'sandbox_demo',
  `payment_status` ENUM('simulated_paid', 'pending', 'verified', 'failed') NOT NULL DEFAULT 'simulated_paid',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_payments_order` (`order_id`),
  CONSTRAINT `fk_payments_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Contact Messages Table
CREATE TABLE IF NOT EXISTS `messages` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL,
  `subject` VARCHAR(180) NOT NULL,
  `message` TEXT NOT NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed Required 7 Categories
INSERT INTO `categories` (`name`, `slug`, `description`) VALUES
('Logo Designs', 'logo-designs', 'Custom brand marks, wordmarks, emblems, and vector logos.'),
('Digital Art', 'digital-art', 'Original digital paintings, architectural prints, and fine artwork.'),
('Illustrations', 'illustrations', 'Editorial, botanical, character, and vector illustrations.'),
('Templates', 'templates', 'Editable presentation, portfolio, and print-ready layout templates.'),
('Social Media Designs', 'social-media-designs', 'Cohesive post grids, carousel suites, and story templates.'),
('Business Branding', 'business-branding', 'Complete stationery suites, brand guidelines, and identity kits.'),
('Posters and Graphics', 'posters-and-graphics', 'Swiss-grid posters, event flyers, and exhibition print graphics.')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `description` = VALUES(`description`);

-- Seed Sample Showcase Products (Admin can edit, replace images, or delete anytime)
INSERT INTO `products` (`category_id`, `name`, `description`, `price`, `image_path`, `file_format`, `is_featured`) VALUES
(1, 'Grain & Hearth Artisanal Bakery Logo', 'Minimalist geometric wheat emblem and warm serif wordmark designed for artisan bakeries, cafes, and organic food studios. Includes scalable vector files and print-ready monochrome lockups.', 29.00, 'uploads/logo_aurora_bakery.jpg', 'SVG, AI, EPS, PNG', 1),
(2, 'Mediterranean Arches & Botanicals Print', 'Museum-grade digital artwork blending Mediterranean architectural arches with stylized botanical foliage in cobalt, sage, and warm ochre. Ready for fine-art printing or editorial licensing.', 24.00, 'uploads/art_ethereal_botanical.jpg', 'PNG (300 DPI), PDF, TIFF', 1),
(6, 'Aurora Architects Brand Identity Suite', 'Complete business branding stationery kit featuring matte charcoal and warm alabaster business cards, letterhead, envelope templates, and geometric monogram system.', 48.00, 'uploads/brand_nordic_studio.jpg', 'AI, INDD, PDF, SVG', 1),
(7, 'Swiss Geometric Exhibition Poster', 'Bold Bauhaus-inspired asymmetric grid poster design in deep navy, vermilion, and warm sand. Ideal for gallery exhibitions, design conferences, and studio wall prints.', 19.00, 'uploads/poster_bauhaus_exhibit.jpg', 'PDF, AI, PNG (A2/A3)', 1),
(5, 'Curated Feed Editorial Social Media Kit', '12-piece modular social media template grid crafted for creative studios and modern founders. Clean typography, balanced whitespace, and cohesive cobalt/ivory color tokens.', 22.00, 'uploads/template_social_kit.jpg', 'FIG, PSD, PNG', 1),
(3, 'Minimalist Studio Vector Icon & Print Pack', 'Hand-crafted geometric vector mark collection and framed botanical line illustrations suited for packaging, studio websites, and creative lookbooks.', 26.00, 'uploads/artify_hero_showcase.jpg', 'SVG, AI, PNG', 0);
