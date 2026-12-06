<?php
/**
 * Copy this file to config/secrets.php and add your server-side keys.
 * Never commit config/secrets.php to version control or expose keys in HTML/JS.
 */

return [
    // Optional Gemini API Key for AI Modules 1-5 (https://aistudio.google.com/apikey)
    'GEMINI_API_KEY' => '',

    // Optional JazzCash Sandbox Merchant Credentials (only if testing live sandbox API)
    'JAZZCASH_MERCHANT_ID' => '',
    'JAZZCASH_PASSWORD' => '',
    'JAZZCASH_INTEGRITY_SALT' => '',
    'JAZZCASH_SANDBOX_MODE' => true,
];
