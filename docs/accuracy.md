# Context Meter 0.6.0 accuracy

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

## Browser checks

On one [public Gemini conversation](https://gemini.google.com/share/feeb9524b542) with 1,022 loaded messages, the extension counted 59,814 tokens. Running the reference tokenizer on the message bodies gave 59,608, a 0.35% difference. Counting page text including accessibility labels instead gave 71,237. This comparison depends on the same definition of message text and cannot detect all extraction errors.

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

To regenerate the bundled Gemma vocabulary, run `python tools/prepare-gemini.py data/gemma4.json`. The script verifies the source hash and keeps the alphabet and ordered merge outputs. The [Google model files](https://huggingface.co/google/gemma-4-E4B-it/tree/4ecc2ba63bcac23ba4a767fc87025b1450f84c9c) are distributed under [Apache 2.0](../vendor/gemma4.LICENSE).
