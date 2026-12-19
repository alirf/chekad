import re
from pathlib import Path


def test_all_alembic_revision_ids_fit_default_version_column():
    """Alembic's default version_num column is VARCHAR(32)."""
    repository_root = Path(__file__).resolve().parents[3]
    revision_pattern = re.compile(r'^revision\s*:\s*str\s*=\s*["\']([^"\']+)["\']', re.MULTILINE)

    violations = []
    for migration_file in repository_root.glob("services/*/alembic/versions/*.py"):
        if migration_file.name == "__init__.py":
            continue
        match = revision_pattern.search(migration_file.read_text(encoding="utf-8"))
        if match and len(match.group(1)) > 32:
            violations.append(f"{migration_file.relative_to(repository_root)}: {match.group(1)} ({len(match.group(1))})")

    assert not violations, "Alembic revision IDs must be at most 32 characters:\n" + "\n".join(violations)
