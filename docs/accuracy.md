# Context Meter accuracy

These tests measure tokens in supplied text. The web apps can add instructions, memory, tools and attachments, summarize earlier turns or omit part of a chat. The tests cannot establish how close a conversation is to its actual limit.

## Text results

The target was at least 85% of samples within ±15% of the reference. Each sample has equal weight. The mean score is 100% minus the mean absolute percentage error. For example, an estimate of 880 or 1,120 against 1,000 scores 88%.

| Reference | Sample set | Mean score | Within ±15% | Worst error |
|---|---|---:|---:|---:|
| Claude Sonnet 5.5 | Separate files | 93.47% | 29/33 | 18.50% |
| Claude Sonnet 4.6 | Separate files | 94.47% | 32/33 | 18.90% |
| Claude Opus 4.7 | Development | 94.48% | 46/48 | 17.18% |
| Claude Opus 4.6 | Development | 93.73% | 45/48 | 19.39% |
| Gemini proxy, Gemma 4 | Separate files | 99.87% | 33/33 | 0.84% |
| Gemini proxy, Gemma 4 | Development | 99.60% | 48/48 | 3.82% |
| ChatGPT proxy, o200k_base | Both | 100.00% | 81/81 | 0.00% |

The [Opus benchmark](https://github.com/tmokmss/token-opus47-benchmark) includes API counts for 16 categories of prose, code and structured data at three sizes. We used these to tune the Claude estimates. The [separate measurements](https://github.com/aiblog-sources/ai-tool-lab-projects/tree/main/2026-10-16-repo-token-counter) use baseline-subtracted Claude CLI counts for open-source files. We inspected aggregate statistics, so this was not a blind test. These datasets have few short conversational messages. Rounding and per-message formatting matter more on short turns.

The ChatGPT comparison uses Python tiktoken. The Gemini comparison uses the original Google tokenizer with Python tokenizers and no special tokens. [Google's SDK](https://github.com/googleapis/python-genai/blob/main/google/genai/_local_tokenizer_loader.py) uses Gemma 4 for some Gemini models. Both comparisons check our implementation against the chosen vocabulary. The web model may use a different one.

## File size estimates

Version 0.8.0 estimates a supported text file from its size and type. For each model family and content type, divide UTF-8 file bytes by the median bytes per token. The two other scenarios use the observed minimum and maximum densities, rounded outwards. For example, a ChatGPT Markdown file of 11,000 bytes gives about 2,683 tokens with scenarios of 1,341 and 4,231. No accompanying chat message is needed.

The [calibration script](../tools/file-benchmark.py) uses 80 of the text samples from both datasets above. SVG is excluded. Each table cell shows mean absolute percentage error followed by the number of estimates within ±15%. These are calibration results on the same samples used to choose the rates. The ranges cover those samples by construction. They do not guarantee coverage on new files.

| Reference | Code (26) | Prose (35) | Structured data (19) |
|---|---:|---:|---:|
| ChatGPT | 5.3% · 26/26 | 27.3% · 15/35 | 26.7% · 7/19 |
| Claude 4.7+ | 6.2% · 25/26 | 20.2% · 15/35 | 23.4% · 6/19 |
| Claude 4.6 | 6.5% · 26/26 | 21.3% · 21/35 | 28.4% · 6/19 |
| Gemini | 8.0% · 24/26 | 27.5% · 19/35 | 31.3% · 5/19 |

**Size alone missed the 85% target on prose and structured data.** Language, formatting, numerical density and encoding all affect the result. Markdown tables were classified as structured data in the benchmark. The extension only sees the suffix, so it treats Markdown as prose. The manual calculator lets you try another type. Actual usage may be much lower if the service retrieves excerpts. Compressed documents and unsupported uploads get no size-to-token conversion.

## Reasoning and price comparisons

The [local rate table](../pricing.js) calculates what it would cost to send the counted text once as uncached API input. For supported text files the lower and higher scenarios are priced separately. Each input size selects the applicable tier for the whole hypothetical request, including its output. The example reasoning cost is the chosen number of tokens times the output price per million divided by one million. Neither value is an account charge or an observation of hidden tokens. See the [price sources and scope](../README.md#model-and-reasoning-prices).

## Browser checks

The [browser replay](../tools/replay.cjs) loads the extension into a temporary Chromium profile. It checks an original eight-message English and Chinese exchange with code and emoji, then 16 short public benchmark passages. A longer run repeats those 16 passages 64 times to exercise the page and cache. It verifies that the total scales exactly with repetition. The 1,024 messages do not constitute 1,024 independent samples.

| Site | Eight-message total | Eight-message reference | 1,024-message total | 1,024-message reference | Long run error |
|---|---:|---:|---:|---:|---:|
| ChatGPT | 105 | 105 | 318,464 | 318,464 | 0.00% |
| Claude | 157 | Unavailable | 454,464 | 462,720 | 1.78% |
| Gemini | 104 | 104 | 337,088 | 336,128 | 0.29% |

The reference for the Claude replay sums published Opus 4.7 counts for individual samples. The other references use the local tokenizers described above. The total can exceed the selected window on purpose. This is a browser stress test.

On one Windows machine, the 0.6.0 replay used roughly 3–8 ms of idle script time per second. A 0.7.0 run on the same machine measured 0.06–0.10 ms per second. The replay samples Chromium's page-wide script time over 3.2 seconds on static local pages. Real chat sites also run their own scripts. The change reduces repeated work while idle. Initial page loading can still take longer, particularly when many messages need visibility checks.

The full test suite targets Chromium. Additional temporary-profile smoke tests with Edge 159 and Playwright Firefox 153 loaded the unpacked extension and checked basic counts, handoff and storage reloads for all three synthetic sites. These checks do not verify store installation or signed-in layouts.

On one [public Gemini conversation](https://gemini.google.com/share/feeb9524b542) with 1,022 loaded messages, version 0.7.0 counted 59,794 tokens. Running the Gemma 4 reference tokenizer on the message bodies gave 59,608, a 0.31% difference. Counting raw page text including accessibility labels gave 71,237. A development build missed 249 prompts because Gemini gave screen readers a separate copy. The current filter counts the rendered lines once. The comparison checks consistency on a single page and cannot detect all extraction errors.

Another layout loaded only a small fraction of that conversation. The meter now hides its percentage when it detects empty Gemini turns. The [browser tests](../tests/extension.cjs) check this behavior and use synthetic pages for all three sites. Signed-in conversations and provider-side totals were not tested.

## Reproduce the text results

Use Node.js 22+ and Python 3.10+. Keep the downloads in a separate folder called `data`. The test uses the extension's bundled JavaScript. The first run of tiktoken may download its public vocabulary.

1. Save Google's [tokenizer.json](https://huggingface.co/google/gemma-4-E4B-it/resolve/4ecc2ba63bcac23ba4a767fc87025b1450f84c9c/tokenizer.json) as `gemma4.json` and the [Opus benchmark archive](https://codeload.github.com/tmokmss/token-opus47-benchmark/zip/c6f5ecdef4b383e66dafcdcd9f8a73e1dc6b4931) as `samples.zip`.
2. For the separate files, add `claude_counts.csv` and `claude_counts_extra.csv` from the [results folder](https://github.com/aiblog-sources/ai-tool-lab-projects/tree/main/2026-10-16-repo-token-counter/results). Download these source archives without extracting them. Save each under the linked name.
   [requests.zip](https://codeload.github.com/psf/requests/zip/611c616),
   [express.zip](https://codeload.github.com/expressjs/express/zip/a419aa7),
   [ky.zip](https://codeload.github.com/sindresorhus/ky/zip/3541888),
   [cobra.zip](https://codeload.github.com/spf13/cobra/zip/adbc881),
   [ripgrep.zip](https://codeload.github.com/BurntSushi/ripgrep/zip/3fce3b5).
3. Run these commands from the project root.

```sh
python -m pip install tokenizers==1.0.1 tiktoken==0.14.0
python tools/benchmark.py data
```

To reproduce the file size calibration with both datasets available, run `python tools/file-benchmark.py data`.

With [Playwright installed](../CONTRIBUTING.md#run-the-tests), run `node tools/replay.cjs data` for the browser comparison. Pass an unpacked extension directory as a second argument to test a particular build. The replay exits with an error if a reference total differs by more than 15% or the repeated count fails to scale.

To regenerate the bundled Gemma vocabulary, run `python tools/prepare-gemini.py data/gemma4.json`. The script verifies the source hash and keeps the alphabet and ordered merge outputs. The [Google model files](https://huggingface.co/google/gemma-4-E4B-it/tree/4ecc2ba63bcac23ba4a767fc87025b1450f84c9c) are distributed under [Apache 2.0](../vendor/gemma4.LICENSE).
