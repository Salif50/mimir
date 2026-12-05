.PHONY: setup dev backend frontend run test build check clean

setup:
	python3 -m venv .venv
	.venv/bin/python -m pip install --upgrade pip
	.venv/bin/python -m pip install -e '.[test]'
	npm --prefix frontend ci
	npm --prefix frontend run build

backend:
	.venv/bin/uvicorn backend.app.main:app --host 127.0.0.1 --port 8765 --reload

frontend:
	npm --prefix frontend run dev

run:
	bash scripts/run.sh

test:
	.venv/bin/pytest
	npm --prefix frontend test

build:
	npm --prefix frontend run build

check: test build

clean:
	rm -rf .pytest_cache .mypy_cache .ruff_cache mimir_local.egg-info frontend/dist frontend/node_modules
	find backend -type d -name __pycache__ -prune -exec rm -rf {} +

