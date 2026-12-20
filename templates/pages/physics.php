<?php $kindLabels = ['book' => 'Sách', 'material' => 'Chuyên đề', 'paper' => 'Đề thi', 'magazine' => 'Tạp chí']; ?>
<main id="main-content" class="main physics-main">
  <div class="world">
    <div class="stage physics" data-planetary="physics">
      <div class="aura"></div><div class="vignette"></div>
      <nav class="satelliteLayer" aria-label="Các kho tài liệu Vật lý">
        <?php foreach ([['VINASAT-1','Sách chuyên Vật lý','book'],['VINASAT-2','Đề thi & đáp án','paper'],['VNREDSat-1','Tài liệu chuyên đề','material'],['PicoDragon','Tạp chí Vật lý','magazine']] as $index => [$spacecraft,$label,$kind]): ?>
          <a class="satelliteLabel" href="/library?kind=<?= $kind ?>&amp;orbit=1" data-satellite="<?= $index ?>" data-spacecraft="<?= e($spacecraft) ?>"><i></i><span><b><?= e($spacecraft) ?></b><small><?= e($label) ?></small></span></a>
        <?php endforeach; ?>
      </nav>
      <div class="geoLabelLayer" aria-hidden="true">
        <span class="geoLabel" data-map-label="vietnam"><b>Việt Nam</b></span>
        <span class="geoLabel" data-map-label="hoang-sa"><b>Hoàng Sa</b></span>
        <span class="geoLabel" data-map-label="truong-sa"><b>Trường Sa</b></span>
        <span class="geoLabel iphoGeoLabel" data-map-label="ipho-paris" data-ipho-year="2025"><b>Paris<br><small>IPhO 2025</small></b></span>
        <span class="geoLabel iphoGeoLabel" data-map-label="ipho-isfahan" data-ipho-year="2024"><b>Isfahan<br><small>IPhO 2024</small></b></span>
        <span class="geoLabel iphoGeoLabel" data-map-label="ipho-tokyo" data-ipho-year="2023"><b>Tokyo<br><small>IPhO 2023</small></b></span>
        <span class="geoLabel iphoGeoLabel" data-map-label="ipho-vilnius" data-ipho-year="2021"><b>Vilnius<br><small>IPhO 2021</small></b></span>
        <span class="geoLabel iphoGeoLabel" data-map-label="ipho-tel-aviv" data-ipho-year="2019"><b>Tel Aviv<br><small>IPhO 2019</small></b></span>
        <span class="geoLabel iphoGeoLabel" data-map-label="ipho-lisbon" data-ipho-year="2018"><b>Lisbon<br><small>IPhO 2018</small></b></span>
        <span class="geoLabel iphoGeoLabel" data-map-label="ipho-yogyakarta" data-ipho-year="2017"><b>Yogyakarta<br><small>IPhO 2017</small></b></span>
        <span class="geoLabel iphoGeoLabel" data-map-label="ipho-zurich" data-ipho-year="2016"><b>Zurich<br><small>IPhO 2016</small></b></span>
        <span class="geoLabel iphoGeoLabel" data-map-label="ipho-mumbai" data-ipho-year="2015"><b>Mumbai<br><small>IPhO 2015</small></b></span>
        <span class="geoLabel iphoGeoLabel" data-map-label="ipho-astana" data-ipho-year="2014"><b>Astana<br><small>IPhO 2014</small></b></span>
      </div>
    </div>
  </div>
  <div class="spectralWash" aria-hidden="true"></div>
  <section class="hero" aria-label="PhysX-CNH">
    <div class="atlasIntro">
      <p class="atlasIndex">PhysX-CNH · Thư viện</p>
      <h1>Vật lý</h1>
      <nav class="atlasKinds" aria-label="Duyệt theo loại">
        <?php foreach ($kindLabels as $key => $label): ?>
          <a href="/library?kind=<?= e($key) ?>"><span><?= e($label) ?></span><small><?= number_format($counts[$key], 0, ',', '.') ?></small><?= icon('arrow',16) ?></a>
        <?php endforeach; ?>
      </nav>
    </div>
    <details class="relay" data-relay>
      <summary class="trigger"><span class="beacon"><?= icon('satellite',18) ?><i></i></span><span class="triggerCopy"><strong>Houston, tài liệu tới</strong><small>Đã nhận <?= str_pad((string) count($inbound), 2, '0', STR_PAD_LEFT) ?> tín hiệu</small></span><span class="chevron">⌄</span></summary>
      <div class="transmission"><header><span><?= icon('satellite',14) ?> Tiếp sóng / <b data-relay-source>K2-18 b</b></span><b>Đang nhận</b></header><div class="message"><strong>Tài liệu mới vào quỹ đạo</strong></div><ol>
        <?php foreach ($inbound as $index => $document): ?><li><a href="/document/<?= e($document['slug']) ?>"><span><?= str_pad((string) ($index + 1), 2, '0', STR_PAD_LEFT) ?></span><span class="documentCopy"><strong><?= e($document['title']) ?></strong><small><?= e($kindLabels[$document['kind']] ?? 'Tài liệu') ?></small></span><?= icon('arrow',15) ?></a></li><?php endforeach; ?>
      </ol></div>
    </details>
    <div class="heroActions"><a href="/library">Thư viện <?= icon('arrow',18) ?></a><a href="/guides/roadmap">Lộ trình</a></div>
  </section>
  <section class="observatory">
    <section class="shelf">
      <p class="atlasIndex">Tra cứu nhanh</p>
      <h2>Kho tài liệu</h2>
      <div class="atlasLinks">
      <?php foreach ($kindLabels as $key => $label): ?>
        <a href="/library?kind=<?= e($key) ?>"><?= e($label) ?> <small><?= number_format($counts[$key], 0, ',', '.') ?></small> <?= icon('arrow',16) ?></a>
      <?php endforeach; ?>
      </div>
      <?php if ($years): ?>
        <h2>Olympic Vật lý quốc tế</h2>
        <nav class="atlasYears" aria-label="Đề IPhO theo năm">
          <?php foreach ($years as $year): ?>
            <a href="/library?kind=paper&amp;competition=ipho&amp;year=<?= $year ?>">IPhO <?= $year ?></a>
          <?php endforeach; ?>
          <a href="/library?kind=paper&amp;competition=ipho">Tất cả các năm <?= icon('arrow',16) ?></a>
        </nav>
      <?php endif; ?>
    </section>
  </section>
</main>
