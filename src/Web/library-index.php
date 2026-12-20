<?php
declare(strict_types=1);

if (!isset($catalogService, $version, $documents)) {
    http_response_code(404);
    exit;
}

// Revalidate independently of the HTML and all filter/query parameters.
$etag = '"' . hash('sha256', 'index-v2|' . $version . '|' . $collectionId) . '"';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=0, must-revalidate');
header('ETag: ' . $etag);
if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) {
    http_response_code(304);
    exit;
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
$json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
if (function_exists("apcu_store")) apcu_store($etag, $json, 3600);
echo $json;
exit;
