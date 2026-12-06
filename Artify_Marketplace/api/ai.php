<?php
declare(strict_types=1);
require_once __DIR__ . '/../includes/config.php';

header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'message' => 'Method not allowed']);
    exit;
}

$raw = file_get_contents('php://input');
$input = json_decode($raw ?: '{}', true);
if (!is_array($input)) {
    $input = [];
}

if (!verifyCsrfToken($input['csrf_token'] ?? '')) {
    http_response_code(403);
    echo json_encode(['ok' => false, 'message' => 'Invalid security token']);
    exit;
}

$module = (string) ($input['module'] ?? '');
$demoMode = !empty($input['demo_mode']);
$apiKey = getSecret('GEMINI_API_KEY');
$pdo = getDB();

// Helper to call Gemini API safely from server-side PHP
function callGeminiJson(string $apiKey, string $promptText): array
{
    $url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent?key=' . urlencode($apiKey);
    $payload = [
        'contents' => [
            ['parts' => [['text' => $promptText]]]
        ],
        'generationConfig' => [
            'responseMimeType' => 'application/json',
        ],
    ];

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode($payload),
        CURLOPT_TIMEOUT => 20,
    ]);

    $resp = curl_exec($ch);
    $err = curl_error($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($resp === false || $code >= 400) {
        return ['ok' => false, 'message' => 'Gemini API request failed (' . ($err ?: 'HTTP ' . $code) . ').'];
    }

    $decoded = json_decode($resp, true);
    $text = $decoded['candidates'][0]['content']['parts'][0]['text'] ?? '';
    $json = json_decode($text, true);
    if (!is_array($json)) {
        return ['ok' => false, 'message' => 'Received unexpected response format from Gemini API.'];
    }
    return ['ok' => true, 'data' => $json];
}

// Module 5: AI Design Recommendations (queries real MySQL catalog)
if ($module === 'recommendations') {
    $category = trim((string) ($input['category'] ?? ''));
    $interest = trim((string) ($input['interest'] ?? ''));

    $sql = 'SELECT p.id, p.name, p.description, p.price, p.image_path, c.name AS category_name
            FROM products p
            INNER JOIN categories c ON c.id = p.category_id
            WHERE 1=1';
    $params = [];
    if ($category !== '' && $category !== 'all') {
        $sql .= ' AND c.slug = ?';
        $params[] = $category;
    }
    if ($interest !== '') {
        $sql .= ' AND (p.name LIKE ? OR p.description LIKE ? OR c.name LIKE ?)';
        $like = '%' . $interest . '%';
        $params[] = $like;
        $params[] = $like;
        $params[] = $like;
    }
    $sql .= ' ORDER BY p.is_featured DESC, p.created_at DESC LIMIT 3';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $products = $stmt->fetchAll();

    if (empty($products)) {
        $fallback = $pdo->query('SELECT p.id, p.name, p.description, p.price, p.image_path, c.name AS category_name FROM products p INNER JOIN categories c ON c.id = p.category_id ORDER BY p.is_featured DESC, p.created_at DESC LIMIT 3');
        $products = $fallback->fetchAll();
    }

    $rationale = 'Recommended directly from the Artify catalog based on your selected category and creative brief.';
    if ($apiKey !== '' && !$demoMode && !empty($products)) {
        $names = implode(', ', array_column($products, 'name'));
        $aiRes = callGeminiJson(
            $apiKey,
            'Return JSON {"rationale":"..."} in 1 concise sentence explaining why these marketplace designs match interest "' . $interest . '" in category "' . $category . '": ' . $names
        );
        if ($aiRes['ok'] && !empty($aiRes['data']['rationale'])) {
            $rationale = (string) $aiRes['data']['rationale'];
        }
    }

    echo json_encode([
        'ok' => true,
        'demo' => ($apiKey === '' || $demoMode),
        'data' => ['rationale' => $rationale, 'products' => $products],
    ]);
    exit;
}

// If no API key and not explicitly running Demo Preview Mode, be transparent!
if ($apiKey === '' && !$demoMode) {
    echo json_encode([
        'ok' => false,
        'configured' => false,
        'message' => 'No GEMINI_API_KEY configured on the PHP server. Add your key in config/secrets.php, or enable "Demo Preview Mode" to test sample outputs.',
    ]);
    exit;
}

// Live Gemini API handling for Modules 1-4
if ($apiKey !== '' && !$demoMode) {
    if ($module === 'idea_generator') {
        $userPrompt = trim((string) ($input['prompt'] ?? ''));
        $res = callGeminiJson($apiKey, "You are a senior creative director on Artify. For the request: \"$userPrompt\", return JSON with keys: concept_title (string), description (string), font_suggestions (string), icon_ideas (string), colors (array of 4 objects with name and hex).");
        echo json_encode($res);
        exit;
    }
    if ($module === 'palette_generator') {
        $theme = trim((string) ($input['theme'] ?? ''));
        $res = callGeminiJson($apiKey, "For the design theme \"$theme\", return JSON with keys: palette_name (string), usage_note (string), swatches (array of 5 objects with role and hex).");
        echo json_encode($res);
        exit;
    }
    if ($module === 'design_assistant') {
        $b = trim((string) ($input['business_type'] ?? ''));
        $p = trim((string) ($input['purpose'] ?? ''));
        $c = trim((string) ($input['preferred_colors'] ?? ''));
        $s = trim((string) ($input['style'] ?? ''));
        $res = callGeminiJson($apiKey, "Create a concise creative direction for business_type=\"$b\", purpose=\"$p\", preferred_colors=\"$c\", style=\"$s\". Return JSON with keys: direction_title (string), summary (string), recommendations (array of 4 actionable strings).");
        echo json_encode($res);
        exit;
    }
    if ($module === 'description_writer') {
        requireAdmin();
        $name = trim((string) ($input['product_name'] ?? ''));
        $cat = trim((string) ($input['category'] ?? ''));
        $notes = trim((string) ($input['notes'] ?? ''));
        $res = callGeminiJson($apiKey, "Write a clear, professional digital marketplace product description for \"$name\" in category \"$cat\". Notes: \"$notes\". Return JSON with keys: description (string, 2-3 sentences), keywords (array of 5 strings).");
        echo json_encode($res);
        exit;
    }
}

// Clearly labelled Demo Preview outputs when Demo Mode is explicitly selected
if ($module === 'idea_generator') {
    $prompt = trim((string) ($input['prompt'] ?? 'Brand Design'));
    echo json_encode([
        'ok' => true,
        'demo' => true,
        'data' => [
            'concept_title' => 'Editorial Craft Concept for: ' . mb_substr($prompt, 0, 48),
            'description' => 'A clean geometric emblem paired with balanced negative space and warm tactile typography so the mark scales cleanly from packaging stamps to mobile app icons.',
            'font_suggestions' => 'Outfit (Display Headings) paired with Plus Jakarta Sans (Body Copy)',
            'icon_ideas' => 'Minimalist single-line emblem combining negative-space framing with an iconic silhouette.',
            'colors' => [
                ['name' => 'Deep Ink', 'hex' => '#0F172A'],
                ['name' => 'Cobalt Accent', 'hex' => '#1D4ED8'],
                ['name' => 'Warm Sand', 'hex' => '#D6C7B2'],
                ['name' => 'Alabaster', 'hex' => '#F8FAFC'],
            ],
        ],
    ]);
    exit;
}

if ($module === 'palette_generator') {
    $theme = trim((string) ($input['theme'] ?? 'Modern Studio'));
    echo json_encode([
        'ok' => true,
        'demo' => true,
        'data' => [
            'palette_name' => 'Curated Balance — ' . $theme,
            'usage_note' => '60% Alabaster canvas, 30% Deep Slate structure, 10% Cobalt & Amber focal accents.',
            'swatches' => [
                ['role' => 'Canvas', 'hex' => '#F8FAFC'],
                ['role' => 'Primary Ink', 'hex' => '#0F172A'],
                ['role' => 'Muted Slate', 'hex' => '#475569'],
                ['role' => 'Primary Accent', 'hex' => '#1D4ED8'],
                ['role' => 'Warm Highlight', 'hex' => '#D97706'],
            ],
        ],
    ]);
    exit;
}

if ($module === 'design_assistant') {
    $b = trim((string) ($input['business_type'] ?? 'Creative Brand'));
    $s = trim((string) ($input['style'] ?? 'Minimalist'));
    echo json_encode([
        'ok' => true,
        'demo' => true,
        'data' => [
            'direction_title' => $s . ' Visual Direction for ' . $b,
            'summary' => 'Anchor the identity with a crisp grid, restrained 2-font hierarchy, and high-contrast focal imagery.',
            'recommendations' => [
                'Lead with a primary horizontal wordmark and a simplified square monogram for social avatars.',
                'Keep backgrounds neutral so featured artwork and product mockups command attention.',
                'Use consistent 4:3 framing and tabular pricing figures across promotional templates.',
                'Export final deliverables in SVG, PDF, and high-resolution PNG formats.',
            ],
        ],
    ]);
    exit;
}

if ($module === 'description_writer') {
    requireAdmin();
    $name = trim((string) ($input['product_name'] ?? 'Digital Design'));
    $cat = trim((string) ($input['category'] ?? 'Digital Art'));
    echo json_encode([
        'ok' => true,
        'demo' => true,
        'data' => [
            'description' => "$name is a professionally crafted $cat asset built with clean vector geometry and balanced visual hierarchy. Ready for print, web, and commercial client presentations with organized editable layers.",
            'keywords' => ['digital design', strtolower($cat), 'editable template', 'modern branding', 'high resolution'],
        ],
    ]);
    exit;
}

echo json_encode(['ok' => false, 'message' => 'Unknown AI module requested.']);
