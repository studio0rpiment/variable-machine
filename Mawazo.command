#!/bin/bash
# Mawazo's model, on its own: double-click this file to start Variable Machine
# opened straight into Mawazo's walkthrough, and nothing else on the page.
#
# Mawazo is a desktop widget and a website that help creative people find ideas
# when they are stuck. This makes the model behind them: a small language model
# in Ollama, steered and trained in Variable Machine. The widget and the website
# are built outside Variable Machine.
#
# It is Variable Machine.command, started for one project: the same checks, the
# same install the first time, the same app. Everything it makes stays in the
# workspace folder beside this file, on this computer.
# To stop it, close this Terminal window (or press ctrl-C).

HERE="$(cd "$(dirname "$0")" && pwd)"
export VARIABLE_MACHINE_PROJECT=mawazo
exec "$HERE/Variable Machine.command"
