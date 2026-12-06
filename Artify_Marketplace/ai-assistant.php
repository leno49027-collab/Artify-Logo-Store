<?php
require_once __DIR__ . '/includes/config.php';
$pageTitle = 'AI Design Studio — Artify';
$pdo = getDB();
$categories = $pdo->query('SELECT * FROM categories ORDER BY id ASC')->fetchAll();
$hasKey = getSecret('GEMINI_API_KEY') !== '';
require __DIR__ . '/includes/header.php';
?>

<section class="section">
  <div class="container">
    <div class="section-header">
      <div>
        <h1 class="section-title">AI Design Studio</h1>
        <p class="section-sub">Creative brainstorming tools for logos, color palettes, briefs, and catalog matches.</p>
      </div>
      <label style="display:flex; align-items:center; gap:8px; font-size:0.88rem;">
        <input type="checkbox" id="aiGlobalDemo" <?= !$hasKey ? 'checked' : '' ?>>
        Demo Preview Mode (when no API key is configured)
      </label>
    </div>

    <?php if (!$hasKey): ?>
      <div class="alert alert-info">
        <strong>Server API Status:</strong> No <code>GEMINI_API_KEY</code> is set in <code>config/secrets.php</code>. Demo Preview Mode is enabled so you can test the interface, or add your Gemini key in <code>config/secrets.php</code> for live responses.
      </div>
    <?php endif; ?>

    <div class="filter-tabs">
      <button type="button" class="filter-tab active js-ai-tab" data-target="panel-idea">1. Idea Generator</button>
      <button type="button" class="filter-tab js-ai-tab" data-target="panel-palette">2. Color Palette</button>
      <button type="button" class="filter-tab js-ai-tab" data-target="panel-assistant">3. Design Assistant</button>
      <button type="button" class="filter-tab js-ai-tab" data-target="panel-recommend">4. Catalog Recommendations</button>
    </div>

    <div id="panel-idea" class="ai-panel panel">
      <h2>AI Design Idea Generator</h2>
      <p class="muted-meta">Describe what you want to create (for example: "I need a modern logo idea for a bakery").</p>
      <form id="aiIdeaForm" class="form-grid" style="margin-top:16px;">
        <div class="form-group">
          <label for="aiIdeaPrompt">Your Design Prompt</label>
          <input type="text" id="aiIdeaPrompt" class="form-control" placeholder="e.g., I need a modern logo idea for a bakery" required>
        </div>
        <button type="submit" class="btn btn-primary" style="justify-self:start;">Generate Concept</button>
      </form>
      <div id="aiIdeaOutput" style="margin-top:20px;"></div>
    </div>

    <div id="panel-palette" class="ai-panel panel" style="display:none;">
      <h2>AI Color Palette Generator</h2>
      <p class="muted-meta">Enter a business type or aesthetic theme to receive HEX color combinations.</p>
      <form id="aiPaletteForm" class="form-grid" style="margin-top:16px;">
        <div class="form-group">
          <label for="aiPaletteTheme">Business Type or Theme</label>
          <input type="text" id="aiPaletteTheme" class="form-control" placeholder="e.g., Minimalist Architecture Studio" required>
        </div>
        <button type="submit" class="btn btn-primary" style="justify-self:start;">Generate Palette</button>
      </form>
      <div id="aiPaletteOutput" style="margin-top:20px;"></div>
    </div>

    <div id="panel-assistant" class="ai-panel panel" style="display:none;">
      <h2>AI Design Assistant</h2>
      <p class="muted-meta">Answer four quick creative questions to receive a tailored design direction.</p>
      <form id="aiAssistantForm" class="form-grid" style="margin-top:16px;">
        <div class="form-group">
          <label for="assistBusiness">Business Type</label>
          <input type="text" id="assistBusiness" class="form-control" placeholder="e.g., Specialty Coffee Roastery" required>
        </div>
        <div class="form-group">
          <label for="assistPurpose">Design Purpose</label>
          <input type="text" id="assistPurpose" class="form-control" placeholder="e.g., Logo, packaging stickers, and Instagram kit" required>
        </div>
        <div class="form-group">
          <label for="assistColors">Preferred Colors</label>
          <input type="text" id="assistColors" class="form-control" placeholder="e.g., Warm sand, espresso brown, forest green" required>
        </div>
        <div class="form-group">
          <label for="assistStyle">Design Style</label>
          <input type="text" id="assistStyle" class="form-control" placeholder="e.g., Clean editorial minimalism" required>
        </div>
        <button type="submit" class="btn btn-primary" style="justify-self:start;">Get Creative Direction</button>
      </form>
      <div id="aiAssistantOutput" style="margin-top:20px;"></div>
    </div>

    <div id="panel-recommend" class="ai-panel panel" style="display:none;">
      <h2>AI Design Recommendations</h2>
      <p class="muted-meta">Discover designs that actually exist in the Artify database based on your category and interest.</p>
      <form id="aiRecommendForm" class="form-grid" style="margin-top:16px;">
        <div class="form-group">
          <label for="recCategory">Preferred Category</label>
          <select id="recCategory" class="form-control">
            <option value="all">All Categories</option>
            <?php foreach ($categories as $cat): ?>
              <option value="<?= e($cat['slug']) ?>"><?= e($cat['name']) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="form-group">
          <label for="recInterest">Project Focus or Keywords</label>
          <input type="text" id="recInterest" class="form-control" placeholder="e.g., bakery, geometric, architecture, social">
        </div>
        <button type="submit" class="btn btn-primary" style="justify-self:start;">Recommend Catalog Items</button>
      </form>
      <div id="aiRecommendOutput" style="margin-top:20px;"></div>
    </div>
  </div>
</section>

<?php require __DIR__ . '/includes/footer.php'; ?>
