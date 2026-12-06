#!/usr/bin/env bash
# Run the independent agent task, then grade the candidate (outside its worktree).
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
revision=ea8ecc4af2e3eaf68ca66fceb1470a7633de8e71
run_dir=$(mktemp -d "${TMPDIR:-/tmp}/hukix-rename.XXXXXXXX")
echo "Experiment directory: $run_dir"

if [[ -n "${HUKIX_CHECKOUT:-}" ]]; then
  checkout=$HUKIX_CHECKOUT
  if [[ $(git -C "$checkout" rev-parse HEAD) != "$revision" ]] ||
     ! git -C "$checkout" diff --quiet HEAD -- nexvora.py; then
    echo "HUKIX_CHECKOUT must contain the pinned, unmodified nexvora.py." >&2
    exit 2
  fi
else
  checkout=$run_dir/hukix
  git init -q "$checkout"
  git -C "$checkout" fetch -q --depth=1 https://github.com/loophalt/hukix.git "$revision"
  git -C "$checkout" checkout -q --detach FETCH_HEAD
fi

cp -R "$here/fixture" "$run_dir/project"
prompt='Rename the pricing helper line_total to item_total across this project. Update every Python reference, keep the public cart_total API and its behavior unchanged, and run the existing tests.'
mkdir "$run_dir/agent-home"
HOME="$run_dir/agent-home" python3 "$checkout/nexvora.py" --cwd "$run_dir/project" --max-steps 16 "$@" "$prompt" | tee "$run_dir/hukix.log"
python3 "$here/grade.py" "$run_dir/project" --output-dir "$run_dir/report"
