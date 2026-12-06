# Artify — Digital Art and Logo Marketplace (XAMPP PHP & MySQL)

Complete university semester project built with **HTML, CSS, JavaScript, jQuery, PHP, and MySQL** for XAMPP.

## Folder Structure

```
Artify_Marketplace/
├── admin/                  # Admin login, dashboard, add/edit/delete products, categories, orders, users, messages
├── api/                    # AJAX endpoints (cart.php, ai.php)
├── assets/
│   ├── css/style.css       # Marketplace & Admin Dashboard stylesheet
│   └── js/main.js          # jQuery interactions, AJAX cart, image preview, AI Studio handlers
├── config/
│   └── secrets.example.php # Server-side API key template (copy to secrets.php)
├── css/                    # Optional CSS override directory
├── database/
│   └── artify_marketplace.sql # Complete MySQL schema & starter data for phpMyAdmin
├── images/                 # Static interface image assets
├── includes/               # PDO config, security helpers, header/footer templates
├── js/                     # Optional JS extension directory
├── uploads/                # Uploaded product images (with starter showcase artwork)
├── index.php               # Homepage
├── explore.php             # Search & filter marketplace
├── categories.php          # Category directory
├── product.php             # Product Details & related recommendations
├── ai-assistant.php        # AI Design Studio (Modules 1, 2, 3, and 5)
├── cart.php                # Shopping Cart
├── checkout.php            # Checkout (clearly separated Sandbox Demo mode)
├── orders.php              # Order Confirmation & Order History
├── login.php               # Customer Login
├── register.php            # Customer Registration
├── about.php               # About Us
└── contact.php             # Contact Us (Aleena Zainab · 03467467950)
```

## Step-by-Step XAMPP Installation

1. **Install & Start XAMPP**
   - Open XAMPP Control Panel and start **Apache** and **MySQL**.
2. **Copy Project Folder**
   - Extract or place the `Artify_Marketplace` folder inside:
     `C:\xampp\htdocs\Artify_Marketplace`
3. **Import MySQL Database**
   - Open `http://localhost/phpmyadmin` in your browser.
   - Click **Import**, choose `C:\xampp\htdocs\Artify_Marketplace\database\artify_marketplace.sql`, and click **Go**.
   - This creates the `artify_marketplace` database, all 8 relational tables (`users`, `categories`, `products`, `cart`, `orders`, `order_items`, `payments`, `messages`), the 7 categories, and sample showcase products.
4. **Initialize Your Primary Admin Account**
   - Visit `http://localhost/Artify_Marketplace/admin/login.php`.
   - On your first visit, Artify displays the **First-Run Admin Setup** form so you can create your own Admin name, email, and password (stored securely via `password_hash()`). Once created, the setup form locks automatically.
5. **Configure Optional Gemini AI Key (Server-Side)**
   - Copy `config/secrets.example.php` to `config/secrets.php`.
   - Paste your Gemini API key into `'GEMINI_API_KEY'`.
   - If no key is configured, the AI modules clearly notify you and provide a labelled **Demo Preview Mode** checkbox for presentations.
6. **Browse the Live Website**
   - Public Storefront: `http://localhost/Artify_Marketplace/`
   - Admin Dashboard: `http://localhost/Artify_Marketplace/admin/dashboard.php`

## Security Highlights
- Passwords hashed using PHP `password_hash()` and verified with `password_verify()`.
- All MySQL queries use PDO prepared statements (`ATTR_EMULATE_PREPARES => false`).
- All dynamic outputs escaped with `htmlspecialchars()` (`e()` helper).
- Admin routes protected via `requireAdmin()` session checks + CSRF tokens on POST forms.
- Product image uploads validated via `finfo` MIME checking, `getimagesize()`, extension allowlist, and 5 MB size cap.
- Payment checkout clearly separates **Sandbox Demo Mode** from live production gateways and never collects or stores JazzCash PINs or passwords.
