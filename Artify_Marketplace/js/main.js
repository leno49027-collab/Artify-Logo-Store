$(function () {
  const baseUrl = window.ARTIFY_BASE_URL || '/Artify_Marketplace';
  const csrfToken = window.ARTIFY_CSRF || '';

  // Mobile Menu Toggle
  $('#mobileMenuToggle').on('click', function () {
    $('#mobileNav').toggleClass('open');
  });

  // Live Image Upload Preview in Admin Add/Edit Forms
  $('#productImageInput').on('change', function () {
    const file = this.files && this.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
      $('#productImagePreview').attr('src', e.target.result).show();
    };
    reader.readAsDataURL(file);
  });

  // AJAX Add to Cart
  $(document).on('click', '.js-add-to-cart', function () {
    const $btn = $(this);
    const productId = $btn.data('product-id');
    $btn.prop('disabled', true).text('Adding...');

    $.ajax({
      url: baseUrl + '/api/cart.php',
      method: 'POST',
      dataType: 'json',
      data: {
        action: 'add',
        product_id: productId,
        csrf_token: csrfToken
      },
      success: function (res) {
        if (res.ok) {
          $('#nav-cart-count').text(res.cart_count);
          $btn.text('Added to Cart');
          setTimeout(function () {
            $btn.prop('disabled', false).text('Add to Cart');
          }, 1200);
        } else {
          $btn.prop('disabled', false).text('Add to Cart');
        }
      },
      error: function () {
        $btn.prop('disabled', false).text('Add to Cart');
      }
    });
  });

  // Admin Module 4: AI Product Description Writer
  $('#aiWriteDescBtn').on('click', function () {
    const name = $('#productNameInput').val().trim();
    const category = $('#productCategoryInput option:selected').text().trim();
    const notes = $('#productDescInput').val().trim();
    const useDemo = $('#aiDemoToggle').is(':checked');

    if (!name) {
      $('#aiDescStatus').text('Please enter a Product Name first so AI can write a tailored description.').show();
      return;
    }

    const $btn = $(this);
    $btn.prop('disabled', true).text('Generating...');
    $('#aiDescStatus').text('Generating editable description suggestion...').show();

    $.ajax({
      url: baseUrl + '/api/ai.php',
      method: 'POST',
      contentType: 'application/json',
      dataType: 'json',
      data: JSON.stringify({
        module: 'description_writer',
        product_name: name,
        category: category,
        notes: notes,
        demo_mode: useDemo,
        csrf_token: csrfToken
      }),
      success: function (res) {
        $btn.prop('disabled', false).text('Suggest Description with AI');
        if (res.ok && res.data) {
          const keywords = (res.data.keywords || []).join(', ');
          const suggestion = res.data.description + (keywords ? '\n\nKeywords: ' + keywords : '');
          $('#productDescInput').val(suggestion);
          $('#aiDescStatus').text(res.demo ? 'Demo Mode suggestion inserted. Review and edit before saving.' : 'AI suggestion inserted. Review and edit before publishing.');
        } else {
          $('#aiDescStatus').text(res.message || 'AI key not configured. Enable Demo Preview or set GEMINI_API_KEY in config/secrets.php.');
        }
      },
      error: function () {
        $btn.prop('disabled', false).text('Suggest Description with AI');
        $('#aiDescStatus').text('Could not reach AI service. Check server configuration.');
      }
    });
  });

  // Public AI Studio Tabs & Handlers
  $('.js-ai-tab').on('click', function () {
    const target = $(this).data('target');
    $('.js-ai-tab').removeClass('active');
    $(this).addClass('active');
    $('.ai-panel').hide();
    $('#' + target).show();
  });

  $('#aiIdeaForm').on('submit', function (e) {
    e.preventDefault();
    const prompt = $('#aiIdeaPrompt').val().trim();
    const demoMode = $('#aiGlobalDemo').is(':checked');
    if (!prompt) return;
    $('#aiIdeaOutput').html('<p class="muted-meta">Generating design concept...</p>');

    $.ajax({
      url: baseUrl + '/api/ai.php',
      method: 'POST',
      contentType: 'application/json',
      dataType: 'json',
      data: JSON.stringify({ module: 'idea_generator', prompt: prompt, demo_mode: demoMode, csrf_token: csrfToken }),
      success: function (res) {
        if (!res.ok) {
          $('#aiIdeaOutput').html('<div class="alert alert-info">' + $('<div>').text(res.message).html() + '</div>');
          return;
        }
        const d = res.data;
        const esc = (s) => $('<div>').text(s || '').html();
        let html = '<div class="panel">';
        if (res.demo) html += '<p class="muted-meta">Demo Preview Mode (configure GEMINI_API_KEY for live Gemini output)</p>';
        html += '<h3>' + esc(d.concept_title) + '</h3>';
        html += '<p>' + esc(d.description) + '</p>';
        html += '<p><strong>Font Pairing:</strong> ' + esc(d.font_suggestions) + '</p>';
        html += '<p><strong>Icon / Symbol Idea:</strong> ' + esc(d.icon_ideas) + '</p>';
        html += '<div class="swatch-row">';
        (d.colors || []).forEach(function (c) {
          html += '<div class="swatch-card"><div class="swatch-color" style="background:' + esc(c.hex) + '"></div><div class="swatch-info"><div>' + esc(c.name) + '</div><div>' + esc(c.hex) + '</div></div></div>';
        });
        html += '</div></div>';
        $('#aiIdeaOutput').html(html);
      }
    });
  });

  $('#aiPaletteForm').on('submit', function (e) {
    e.preventDefault();
    const theme = $('#aiPaletteTheme').val().trim();
    const demoMode = $('#aiGlobalDemo').is(':checked');
    if (!theme) return;
    $('#aiPaletteOutput').html('<p class="muted-meta">Generating color palette...</p>');

    $.ajax({
      url: baseUrl + '/api/ai.php',
      method: 'POST',
      contentType: 'application/json',
      dataType: 'json',
      data: JSON.stringify({ module: 'palette_generator', theme: theme, demo_mode: demoMode, csrf_token: csrfToken }),
      success: function (res) {
        if (!res.ok) {
          $('#aiPaletteOutput').html('<div class="alert alert-info">' + $('<div>').text(res.message).html() + '</div>');
          return;
        }
        const d = res.data;
        const esc = (s) => $('<div>').text(s || '').html();
        let html = '<div class="panel">';
        if (res.demo) html += '<p class="muted-meta">Demo Preview Mode</p>';
        html += '<h3>' + esc(d.palette_name) + '</h3><p>' + esc(d.usage_note) + '</p><div class="swatch-row">';
        (d.swatches || []).forEach(function (c) {
          html += '<div class="swatch-card"><div class="swatch-color" style="background:' + esc(c.hex) + '"></div><div class="swatch-info"><div>' + esc(c.role) + '</div><div>' + esc(c.hex) + '</div></div></div>';
        });
        html += '</div></div>';
        $('#aiPaletteOutput').html(html);
      }
    });
  });

  $('#aiAssistantForm').on('submit', function (e) {
    e.preventDefault();
    const demoMode = $('#aiGlobalDemo').is(':checked');
    const payload = {
      module: 'design_assistant',
      business_type: $('#assistBusiness').val().trim(),
      purpose: $('#assistPurpose').val().trim(),
      preferred_colors: $('#assistColors').val().trim(),
      style: $('#assistStyle').val().trim(),
      demo_mode: demoMode,
      csrf_token: csrfToken
    };
    $('#aiAssistantOutput').html('<p class="muted-meta">Preparing creative brief suggestions...</p>');

    $.ajax({
      url: baseUrl + '/api/ai.php',
      method: 'POST',
      contentType: 'application/json',
      dataType: 'json',
      data: JSON.stringify(payload),
      success: function (res) {
        if (!res.ok) {
          $('#aiAssistantOutput').html('<div class="alert alert-info">' + $('<div>').text(res.message).html() + '</div>');
          return;
        }
        const d = res.data;
        const esc = (s) => $('<div>').text(s || '').html();
        let html = '<div class="panel">';
        if (res.demo) html += '<p class="muted-meta">Demo Preview Mode</p>';
        html += '<h3>' + esc(d.direction_title) + '</h3><p>' + esc(d.summary) + '</p><ul>';
        (d.recommendations || []).forEach(function (item) {
          html += '<li>' + esc(item) + '</li>';
        });
        html += '</ul></div>';
        $('#aiAssistantOutput').html(html);
      }
    });
  });

  $('#aiRecommendForm').on('submit', function (e) {
    e.preventDefault();
    const demoMode = $('#aiGlobalDemo').is(':checked');
    const payload = {
      module: 'recommendations',
      category: $('#recCategory').val(),
      interest: $('#recInterest').val().trim(),
      demo_mode: demoMode,
      csrf_token: csrfToken
    };
    $('#aiRecommendOutput').html('<p class="muted-meta">Matching catalog designs...</p>');

    $.ajax({
      url: baseUrl + '/api/ai.php',
      method: 'POST',
      contentType: 'application/json',
      dataType: 'json',
      data: JSON.stringify(payload),
      success: function (res) {
        if (!res.ok) {
          $('#aiRecommendOutput').html('<div class="alert alert-info">' + $('<div>').text(res.message).html() + '</div>');
          return;
        }
        const esc = (s) => $('<div>').text(s || '').html();
        let html = '<p>' + esc(res.data.rationale) + '</p><div class="product-grid">';
        (res.data.products || []).forEach(function (p) {
          html += '<article class="product-card"><div class="product-thumb"><img src="' + esc(baseUrl + '/' + p.image_path) + '" alt="' + esc(p.name) + '"></div><div class="product-body"><div class="product-meta">' + esc(p.category_name) + '</div><h3 class="product-title">' + esc(p.name) + '</h3><div class="product-footer"><span class="price-mono">$' + Number(p.price).toFixed(2) + '</span><a class="btn btn-secondary btn-sm" href="' + esc(baseUrl + '/product.php?id=' + p.id) + '">View Details</a></div></div></article>';
        });
        html += '</div>';
        $('#aiRecommendOutput').html(html);
      }
    });
  });
});
