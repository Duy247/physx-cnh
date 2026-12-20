<?php
$kindLabels = ['book' => 'Sách', 'material' => 'Chuyên đề', 'paper' => 'Đề thi', 'magazine' => 'Tạp chí'];
$initialCount = count($initialDocuments);
?>
<main id="main-content" class="page-shell">
  <p class="page-kicker"><span data-library-total><?= $initialCount ?></span> tài liệu</p>
  <h1 class="page-title" data-library-title><?= e($heading) ?></h1>
  <section class="explorer" data-library data-initial-kind="<?= e($kind) ?>" data-orbit="<?= $orbit ? '1' : '0' ?>">
    <div class="controls">
      <label class="search"><?= icon('search',22) ?><input data-search type="search" value="<?= e($_GET['q'] ?? '') ?>" placeholder="Tìm tên sách, tác giả, kỳ thi…" aria-label="Tìm tài liệu"><kbd>⌘ K</kbd></label>
      <div class="filters">
        <?php if (!$orbit): ?><label>Loại<select data-kind><option value="all">Tất cả</option><?php foreach ($kindLabels as $value => $label): ?><option value="<?= $value ?>" <?= $kind === $value ? 'selected' : '' ?>><?= e($label) ?></option><?php endforeach; ?></select></label><?php endif; ?>
        <span data-paper-filters hidden><label>Kỳ thi<select data-competition><option value="all">Tất cả</option></select></label><label>Năm<select data-year><option value="all">Tất cả</option></select></label></span>
        <label>Ngôn ngữ<select data-language><option value="all">Tất cả</option><option value="vi">Tiếng Việt</option><option value="en">English</option></select></label>
        <label>Sắp xếp<select data-sort><option value="title">Tên tài liệu</option><option value="author">Tác giả</option></select></label>
      </div>
    </div>
    <div class="resultHeading"><p><strong data-result-count><?= $initialCount ?></strong> tài liệu phù hợp</p><button type="button" data-clear hidden>Xóa bộ lọc</button></div>
    <p data-loading hidden role="status"></p>
    <div class="grid" data-results>
      <?php
      // Match the original Vietnamese title sort for the first paint.
      $preview = [];
      if (empty($_GET['q']) && empty($_GET['language']) && empty($_GET['year']) && empty($_GET['competition']) && empty($_GET['sort']) && $kind !== 'paper') {
          $collator = class_exists('Collator') ? new Collator('vi') : null;
          foreach ($initialDocuments as $doc) {
              $key = $collator ? $collator->getSortKey($doc['title']) : strtolower($doc['title']);
              if (count($preview) === 12 && strcmp($key, $preview[11][0]) >= 0) continue;
              $preview[] = [$key, $doc];
              usort($preview, static fn ($a, $b) => strcmp($a[0], $b[0]));
              if (count($preview) > 12) array_pop($preview);
          }
      }
      foreach ($preview as [, $doc]):
          $cover = $catalogService->coverUrl($doc);
          $paperType = $doc['paperType'] ?? '';
          $role = $doc['role'] ?? '';
          $facts = array_filter([
              ['theoretical' => 'Lý thuyết', 'experimental' => 'Thực nghiệm'][$paperType] ?? $paperType,
              ['problem' => 'Đề', 'solution' => 'Đáp án'][$role] ?? $role,
              strtoupper($doc['language'] ?? ''),
              !empty($doc['pages']) ? $doc['pages'] . ' trang' : '',
              !empty($doc['addedAt']) ? 'thêm ' . implode('/', array_reverse(explode('-', $doc['addedAt']))) : '',
          ]);
      ?>
        <article class="card preview" data-slug="<?= e($doc['slug']) ?>">
          <?php if ($cover): ?><span class="cardVisual hasCover"><img src="<?= e($cover) ?>" alt="" loading="lazy" decoding="async" width="82" height="112"></span><?php endif; ?>
          <div>
            <p class="meta"><span><?= e($kindLabels[$doc['kind']] ?? 'Tài liệu') ?></span> <?= e(implode(' · ', $facts)) ?></p>
            <h2><a href="/document/<?= e($doc['slug']) ?>"><?= e($doc['title']) ?></a></h2>
            <?php if (!empty($doc['authors'])): ?><p class="author"><?= e(implode(', ', $doc['authors'])) ?></p><?php endif; ?>
            <?php if (!empty($doc['description'])): ?><p class="description"><?= e($doc['description']) ?></p><?php endif; ?>
          </div>
          <svg class="arrow" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M7 17 17 7M7 7h10v10"/></svg>
        </article>
      <?php endforeach; ?>
    </div>
    <button class="button more" type="button" data-more hidden>Xem thêm</button>
    <div class="empty" data-empty hidden><p>Không tìm thấy tài liệu phù hợp.</p><button class="button" type="button" data-reset>Đặt lại tìm kiếm</button></div>
  </section>
</main>
