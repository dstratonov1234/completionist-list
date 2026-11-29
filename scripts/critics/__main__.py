"""Allow `python -m scripts.critics ...` invocation."""
from .cli import main

if __name__ == "__main__":
    raise SystemExit(main())
