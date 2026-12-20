<?php
$kindLabels = ['book' => 'Sách', 'material' => 'Chuyên đề', 'paper' => 'Đề thi', 'magazine' => 'Tạp chí'];
$initialCount = count($initialDocuments);
?>
<main id="main-content" class="page-shell archive">
  <p class="page-kicker">PhysX-CNH · <?= count($documents) ?> tài liệu</p>
  <h1 class="page-title" data-library-title data-collection="<?= e($collectionTitle) ?>"><?= e($heading) ?></h1>
  <section class="explorer" data-library data-initial-kind="<?= e($kind) ?>" data-orbit="<?= $orbit ? '1' : '0' ?>">
    <div class="queryBar">
      <label class="search"><?= icon('search',22) ?><input data-search type="search" value="<?= e(is_string($_GET['q'] ?? null) ? $_GET['q'] : '') ?>" placeholder="Tìm tên sách, tác giả, kỳ thi…" aria-label="Tìm tài liệu"><kbd>Ctrl K</kbd></label>
      <button type="button" data-open>Bộ lọc</button>
      <button type="button" data-view aria-pressed="false">Danh sách</button>
    </div>
    <aside class="controls" aria-label="Bộ lọc">
      <h2>Bộ lọc</h2>
      <div class="filters">
        <label>Loại<select data-kind><option value="all">Tất cả</option><?php foreach ($kindLabels as $value => $label): ?><option value="<?= $value ?>" <?= $kind === $value ? 'selected' : '' ?>><?= e($label) ?></option><?php endforeach; ?></select></label>
        <span data-paper-filters hidden><label>Kỳ thi<select data-competition><option value="all">Tất cả</option></select></label><label>Năm<select data-year><option value="all">Tất cả</option></select></label></span>
        <label>Ngôn ngữ<select data-language><option value="all">Tất cả</option><option value="vi">Tiếng Việt</option><option value="en">English</option></select></label>
        <label>Sắp xếp<select data-sort><option value="catalog">Thứ tự trong kho</option><option value="title">Tên tài liệu</option><option value="author">Tác giả</option></select></label>
      </div>
      <button type="button" data-filter-clear>Xóa bộ lọc</button>
      <button type="button" data-close>Xem kết quả</button>
    </aside>
    <div class="matches">
    <div data-active></div>
    <div class="paperTabs" data-roles hidden role="group" aria-label="Nội dung đề thi">
      <button type="button" data-role="all" aria-pressed="true">Tất cả</button>
      <button type="button" data-role="problem" aria-pressed="false">Đề bài</button>
      <button type="button" data-role="solution" aria-pressed="false">Lời giải</button>
    </div>
    <div class="resultHeading" role="status"><p><strong data-result-count><?= $initialCount ?></strong> tài liệu phù hợp</p><button type="button" data-clear hidden>Đặt lại</button></div>
    <noscript>Hãy bật JavaScript để tìm kiếm và lọc toàn bộ thư viện.</noscript>
    <p data-loading role="status">Đang tải bộ tìm kiếm…</p>
    <div class="grid" data-results>
      <?php if (empty($_GET['q']) && empty($_GET['competition']) && empty($_GET['year']) && empty($_GET['language']) && empty($_GET['sort']) && $kind !== 'paper'): ?>
        <?php foreach (array_slice($initialDocuments, 0, 12) as $doc):
          $cover = $catalogService->coverUrl($doc);
          $facts = array_filter([
              strtoupper($doc['language'] ?? ''),
              !empty($doc['pages']) ? $doc['pages'] . ' trang' : '',
              !empty($doc['addedAt']) ? 'thêm ' . implode('/', array_reverse(explode('-', $doc['addedAt']))) : '',
          ]);
        ?>
          <article class="card preview" data-type="<?= e($doc['kind']) ?>" data-slug="<?= e($doc['slug']) ?>">
            <span class="cardVisual"><?php if ($cover): ?><img src="<?= e($cover) ?>" alt="" loading="lazy" decoding="async" width="82" height="112"><?php endif; ?></span>
            <div>
              <p class="meta"><span><?= e($kindLabels[$doc['kind']] ?? 'PDF') ?></span> <?= e(implode(' · ', $facts)) ?></p>
              <h2><a href="/document/<?= e($doc['slug']) ?>"><?= e($doc['title']) ?></a></h2>
              <?php if (!empty($doc['authors'])): ?><p class="author"><?= e(implode(', ', $doc['authors'])) ?></p><?php endif; ?>
              <?php if (!empty($doc['description'])): ?><p class="description"><?= e($doc['description']) ?></p><?php endif; ?>
            </div>
          </article>
        <?php endforeach; ?>
      <?php endif; ?>
    </div>
    <button class="button more" type="button" data-more hidden>Xem thêm</button>
    <div class="empty" data-empty hidden><p>Không tìm thấy tài liệu phù hợp.</p><button class="button" type="button" data-reset>Đặt lại tìm kiếm</button></div>
    </div>
  </section>
</main>
