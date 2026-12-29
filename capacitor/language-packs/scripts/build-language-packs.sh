#!/usr/bin/env bash
# Bygg språkpaket + manifest från en AAC-export.
#
# Användning:
#   build-language-packs.sh <aac-katalog> <output-katalog> [--dry-run]
#
# Förväntad struktur i AAC-katalogen (samma som demon exporterar):
#   <aac-katalog>/<språkkod>/<djur>/<saga>.aac     t.ex. sv/…/story-01.aac
# De 5 första sagorna per djur (sorterat) hamnar i free-paketet,
# resten i full-paketet.
#
# SÄKERHET: skriptet LÄSER bara källkatalogen och skriver till output.
# Masters i ~/barn-work/audio-40k-backup/ ska aldrig vara output och
# rörs aldrig. Ryska paketet byggs först efter CC0-nyinspelningen.
set -euo pipefail

SRC="${1:?Ange AAC-katalog}"
OUT="${2:?Ange output-katalog}"
DRY_RUN="${3:-}"
LANGUAGES=(sv en fa ar es de ru hi zh)
FREE_PER_ANIMAL=5

case "$(cd "$OUT" 2>/dev/null && pwd || echo "$OUT")" in
  *barn-work/audio-40k-backup*)
    echo "VÄGRAR: output får inte vara masters-katalogen." >&2; exit 1 ;;
esac

run() {
  if [ "$DRY_RUN" = "--dry-run" ]; then echo "[dry-run] $*"; else "$@"; fi
}

MANIFEST_TMP="$(mktemp)"
echo '{"version":1,"packs":[' > "$MANIFEST_TMP"
first_pack=1

for lang in "${LANGUAGES[@]}"; do
  lang_dir="$SRC/$lang"
  if [ ! -d "$lang_dir" ]; then
    echo "Hoppar över $lang (saknas i $SRC)" >&2
    continue
  fi
  for kind in free full; do
    pack_id="lang_${lang}_${kind}"
    pack_out="$OUT/packs/$pack_id"
    run mkdir -p "$pack_out"
    files_json=""
    count=0
    # Gå igenom djurmappar; första FREE_PER_ANIMAL filerna = free.
    while IFS= read -r animal_dir; do
      index=0
      while IFS= read -r file; do
        index=$((index + 1))
        if [ "$kind" = "free" ] && [ "$index" -gt "$FREE_PER_ANIMAL" ]; then continue; fi
        if [ "$kind" = "full" ] && [ "$index" -le "$FREE_PER_ANIMAL" ]; then continue; fi
        rel="${file#"$SRC"/}"
        run mkdir -p "$pack_out/$(dirname "$rel")"
        run cp "$file" "$pack_out/$rel"
        if [ "$DRY_RUN" != "--dry-run" ]; then
          bytes=$(stat -c%s "$file")
          sha=$(sha256sum "$file" | cut -d' ' -f1)
          files_json="${files_json}{\"path\":\"$rel\",\"bytes\":$bytes,\"sha256\":\"$sha\"},"
        fi
        count=$((count + 1))
      done < <(find "$animal_dir" -maxdepth 1 -type f -name '*.aac' | sort)
    done < <(find "$lang_dir" -mindepth 1 -maxdepth 1 -type d | sort)
    echo "$pack_id: $count filer"
    if [ "$DRY_RUN" != "--dry-run" ]; then
      [ "$first_pack" -eq 0 ] && echo ',' >> "$MANIFEST_TMP"
      first_pack=0
      printf '{"id":"%s","language":"%s","kind":"%s","storyCount":%d,"files":[%s]}' \
        "$pack_id" "$lang" "$kind" "$count" "${files_json%,}" >> "$MANIFEST_TMP"
    fi
  done
done

if [ "$DRY_RUN" != "--dry-run" ]; then
  echo ']}' >> "$MANIFEST_TMP"
  mkdir -p "$OUT"
  mv "$MANIFEST_TMP" "$OUT/manifest.json"
  echo "Manifest: $OUT/manifest.json"
else
  rm -f "$MANIFEST_TMP"
fi
