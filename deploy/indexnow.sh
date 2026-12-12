#!/bin/sh
# Submit every sitemap URL to IndexNow, so Bing and other search engines
# recrawl the site after a deploy. Run it from the site root.
set -eu

host=heymartin.net
key=$(cat indexnow.txt)
urls=$(sed -n 's|.*<loc>\(.*\)</loc>.*|"\1"|p' sitemap.xml | paste -sd, -)

curl -sS --fail-with-body --max-time 30 \
  -H 'Content-Type: application/json; charset=utf-8' \
  -d "{\"host\":\"$host\",\"key\":\"$key\",\"keyLocation\":\"https://$host/indexnow.txt\",\"urlList\":[$urls]}" \
  -w 'IndexNow: HTTP %{http_code}\n' \
  https://api.indexnow.org/indexnow
