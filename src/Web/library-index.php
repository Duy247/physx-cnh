<?php
declare(strict_types=1);

if (!isset($catalogService, $version, $documents)) {
    http_response_code(404);
    exit;
}

// Revalidate independently of the HTML and all filter/query parameters.
header('Vary: Accept-Encoding');
$collator = class_exists('Collator') ? new Collator('vi') : null;
$order = $collator ? 'title' : 'source';
header('X-Catalog-Order: ' . $order);
$etag = 'W/"' . hash('sha256', 'index-v3|' . $order . '|' . $version . '|' . $collectionId) . '"';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=0, must-revalidate');
header('ETag: ' . $etag);
if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) {
    http_response_code(304);
    exit;
}
// Some hosts compress JSON already. Leave negotiated responses to zlib there.
if (function_exists('ob_gzhandler') && !ini_get('zlib.output_compression')
    && !in_array('ob_gzhandler', ob_list_handlers(), true)
    && preg_match('/(?:^|,)\s*gzip\s*(?:,|$)/i', $_SERVER['HTTP_ACCEPT_ENCODING'] ?? '')) {
    ob_start('ob_gzhandler');
}
if (function_exists("apcu_fetch")) {
    $cached = apcu_fetch($etag);
    if (is_string($cached)) {
        echo $cached;
        exit;
    }
}
$payload = [];
foreach ($documents as $document) {
    $record = [
        'slug' => $document['slug'], 'title' => $document['title'], 'authors' => $document['authors'],
        'description' => $document['description'], 'kind' => $document['kind'], 'language' => $document['language'],
        'pages' => $document['pages'], 'addedAt' => $document['addedAt'], 'cover' => $catalogService->coverUrl($document),
        'competition' => $document['competition'] ?? null, 'competitionLabel' => $document['competitionLabel'] ?? null,
        'year' => $document['year'] ?? null, 'role' => $document['role'] ?? null, 'paperType' => $document['paperType'] ?? null,
        'scope' => $document['scope'] ?? null, 'problemNumber' => $document['problemNumber'] ?? null,
    ];
    $payload[] = array_filter($record, static fn ($value, $key) => $key === 'cover' || $value !== null, ARRAY_FILTER_USE_BOTH);
}
// Sort once per cached index. Stable ties retain the original document order.
if ($collator) {
    $keys = array_map(static fn ($doc) => $collator->getSortKey($doc['title']), $payload);
    asort($keys, SORT_STRING);
    $payload = array_map(static fn ($i) => $payload[$i], array_keys($keys));
}
$json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
if (function_exists("apcu_store")) apcu_store($etag, $json, 3600);
echo $json;
exit;
