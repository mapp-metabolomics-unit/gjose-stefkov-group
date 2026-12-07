#!/usr/bin/env python3
"""Build a batch metadata table from a converted-file inventory and Directus export."""

import argparse
from collections import Counter, defaultdict
import csv
from pathlib import Path
import re
from tempfile import NamedTemporaryFile


EXTENSION = ".mzML"
FILENAME_RULES = (
    ("sample", re.compile(r".*_pos_(mcdn_[0-9]{6})_[0-9]{2}_[0-9]{2}")),
    ("QC", re.compile(r"[0-9]{8}_CVOL_(QC_mcdn_.+)")),
    ("standard", re.compile(r"[0-9]{8}_CVOL_((?:FL|PA)_[0-9]{2}_.+)")),
    ("blank", re.compile(r"[0-9]{8}_CVOL_blank_(mcdn_blk_[0-9]{6})")),
    ("blank", re.compile(r"[0-9]{8}_CVOL_(blank_.+)")),
    ("blank", re.compile(r"(blank_mapp_(?:pre|post)_[0-9]+)_[0-9]{8}_CVOL_C18_DDA_pos_[0-9]{14}")),
)
ATTRIBUTE_COLUMNS = {
    "field_observation_subject",
    "col_scientific_name",
    "col_order",
    "col_family",
    "col_genus",
}


def read_table(path):
    """Read a TSV header and its rectangular data rows."""
    with path.open(encoding="utf-8", newline="") as source:
        reader = csv.reader(source, delimiter="\t", strict=True)
        try:
            header = next(reader, [])
            if not header:
                raise ValueError(f"{path} has no header")
            require_unique(header, f"duplicate columns in {path}")
            rows = []
            for row in reader:
                if len(row) != len(header):
                    name = row[0] if row else "empty row"
                    raise ValueError(f"{path} line {reader.line_num} has the wrong number of cells ({name})")
                rows.append(row)
        except csv.Error as error:
            raise ValueError(f"{path} line {reader.line_num} contains invalid TSV ({error})") from error
    return header, rows


def require_unique(values, label):
    """Reject duplicates and list each repeated value once."""
    duplicates = [value for value, count in Counter(values).items() if count > 1]
    require_no_names(label, duplicates)


def require_no_names(label, names):
    """Reject a collection of offending names in deterministic order."""
    if names:
        raise ValueError(f"{label}: {', '.join(sorted(names, key=str.casefold))}")


def classify_inventory(path, exclusions):
    """Return the classifications and sample IDs for selected inventory files."""
    header, rows = read_table(path)
    if "filename" not in header:
        raise ValueError(f"{path} is missing the filename column")
    filename_index = header.index("filename")
    filenames = [row[filename_index] for row in rows]
    require_unique(filenames, "duplicate inventory filenames")
    require_no_names("excluded filenames missing from inventory", exclusions.difference(filenames))

    classified = {}
    unclassified = []
    for filename in filenames:
        if filename in exclusions:
            continue
        if filename.endswith(EXTENSION) and Path(filename).name == filename:
            basename = filename.removesuffix(EXTENSION)
            for sample_type, pattern in FILENAME_RULES:
                match = pattern.fullmatch(basename)
                if match:
                    classified[filename] = (sample_type, match[1])
                    break
            else:
                unclassified.append(filename)
        else:
            unclassified.append(filename or "<empty filename>")
    require_no_names("unclassified files", unclassified)

    filenames_by_id = defaultdict(list)
    for filename, (_, original_sample_id) in classified.items():
        filenames_by_id[original_sample_id].append(filename)
    require_no_names(
        "duplicate original_sample_id values",
        [f"{sample_id} ({', '.join(sorted(names))})" for sample_id, names in filenames_by_id.items() if len(names) > 1],
    )
    return classified


def assemble_metadata(export_path, classified):
    """Join sample metadata and fill non-sample metadata cells with NA."""
    export_header, export_rows = read_table(export_path)
    if export_header[0] != "ms_filename" or "original_sample_id" not in export_header:
        raise ValueError(f"{export_path} requires ms_filename as the first column and original_sample_id as a metadata column")
    metadata_columns = export_header[1:]
    sample_id_index = metadata_columns.index("original_sample_id")
    header = ["filename", "sample_type"] + [
        f"ATTRIBUTE_{column}" if column in ATTRIBUTE_COLUMNS else column for column in metadata_columns
    ]
    require_unique(header, "duplicate output columns")

    samples = {filename for filename, (sample_type, _) in classified.items() if sample_type == "sample"}
    exported_samples = {}
    duplicates = set()
    for export_filename, *metadata in export_rows:
        filename = export_filename if export_filename.endswith(EXTENSION) else export_filename + EXTENSION
        if filename not in samples:
            continue
        if filename in exported_samples:
            duplicates.add(filename)
        exported_samples[filename] = metadata
    require_no_names("duplicate Directus filenames", duplicates)
    require_no_names("no Directus export row for", samples.difference(exported_samples))

    mismatches = []
    rows = []
    counts = dict.fromkeys(("sample", "QC", "blank", "standard"), 0)
    for filename in sorted(classified, key=lambda name: (name not in samples, name.casefold())):
        sample_type, sample_id = classified[filename]
        if sample_type == "sample":
            metadata = exported_samples[filename]
            if metadata[sample_id_index] != sample_id:
                mismatches.append(f"{filename} (expected {sample_id}, found {metadata[sample_id_index]!r})")
        else:
            metadata = ["NA"] * len(metadata_columns)
            metadata[sample_id_index] = sample_id
        rows.append([filename, sample_type, *(cell or "NA" for cell in metadata)])
        counts[sample_type] += 1
    require_no_names("Directus original_sample_id mismatches", mismatches)
    return header, rows, counts, len(export_rows) - len(exported_samples)


def write_table(path, header, rows):
    """Publish the TSV only after writing all of its rows successfully."""
    with NamedTemporaryFile(mode="w", encoding="utf-8", newline="", dir=path.parent, delete=False) as output:
        temporary_path = Path(output.name)
        try:
            writer = csv.writer(output, delimiter="\t", lineterminator="\n")
            writer.writerow(header)
            writer.writerows(rows)
            output.close()
            temporary_path.replace(path)
        finally:
            temporary_path.unlink(missing_ok=True)


def main():
    """Build the table and print the class counts and ignored export count."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directus-export", type=Path, required=True)
    parser.add_argument("--inventory", type=Path, required=True)
    parser.add_argument("--exclude", action="append", default=[], metavar="FILENAME")
    parser.add_argument("--output", type=Path, required=True)
    arguments = parser.parse_args()
    try:
        classified = classify_inventory(arguments.inventory, set(arguments.exclude))
        header, rows, counts, ignored = assemble_metadata(arguments.directus_export, classified)
        write_table(arguments.output, header, rows)
    except (OSError, ValueError) as error:
        parser.exit(1, f"Error: {error}\n")
    for sample_type, count in counts.items():
        print(f"{sample_type}: {count}")
    print(f"Export rows ignored: {ignored}")


if __name__ == "__main__":
    main()
