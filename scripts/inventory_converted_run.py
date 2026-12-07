#!/usr/bin/env python3
"""Inventory the positive-mode mzML files of one acquisition run."""

import argparse
import datetime
import hashlib
import multiprocessing
import os
import re
import stat
import sys

CHUNK_SIZE = 8 * 1024 * 1024
WORKER_COUNT = 4
POSITIVE_MARKER = b'name="positive scan"'
NEGATIVE_MARKER = b'name="negative scan"'
# Bytes kept from the previous chunk so a marker split by a boundary is still seen.
OVERLAP_SIZE = max(len(POSITIVE_MARKER), len(NEGATIVE_MARKER)) - 1
RUN_START_PATTERN = re.compile(rb'<run\b[^>]*?\bstartTimeStamp="([^"]*)"')
COLUMNS = (
    "filename",
    "size_bytes",
    "converted_mtime_utc",
    "mzml_start_timestamp",
    "positive_scans",
    "negative_scans",
    "polarity",
    "sha256",
)


class MissingStartTimeStamp(Exception):
    """Raised when an mzML file has no startTimeStamp on its run element."""


def parse_arguments():
    """Parse the command line."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, metavar="DIRECTORY")
    parser.add_argument(
        "--since",
        required=True,
        metavar="YYYY-MM-DD",
        type=datetime.date.fromisoformat,
    )
    parser.add_argument("--output", required=True, metavar="FILE")
    return parser.parse_args()


def select_files(source, since):
    """Return paths of positive-mode mzML files modified on or after the since date."""
    threshold = datetime.datetime.combine(since, datetime.time()).timestamp()
    selected = []
    with os.scandir(source) as entries:
        for entry in entries:
            if not entry.name.endswith(".mzML") or "_neg" in entry.name:
                continue
            status = entry.stat(follow_symlinks=False)
            if stat.S_ISREG(status.st_mode) and status.st_mtime >= threshold:
                selected.append(entry.path)
    return selected


def derive_polarity(positive_scans, negative_scans):
    """Name the polarity implied by the two scan counts."""
    if positive_scans and negative_scans:
        return "mixed"
    if positive_scans:
        return "positive"
    if negative_scans:
        return "negative"
    return "unknown"


def inventory_file(path):
    """Read one file once and return its inventory row as a dictionary."""
    digest = hashlib.sha256()
    positive_scans = 0
    negative_scans = 0
    acquisition_start = None
    header = b""
    tail = b""
    with open(path, "rb") as handle:
        status = os.fstat(handle.fileno())
        while True:
            chunk = handle.read(CHUNK_SIZE)
            if not chunk:
                break
            digest.update(chunk)
            if acquisition_start is None:
                # The tail is capped, so only the growing header can hold a split run element.
                header += chunk
                match = RUN_START_PATTERN.search(header)
                if match:
                    acquisition_start = match.group(1).decode("ascii")
                    header = b""
            # A match needs at least one byte of the new chunk, so none is counted twice.
            window = tail + chunk
            positive_scans += window.count(POSITIVE_MARKER)
            negative_scans += window.count(NEGATIVE_MARKER)
            tail = window[-OVERLAP_SIZE:]
    if acquisition_start is None:
        raise MissingStartTimeStamp(path)
    modified = datetime.datetime.fromtimestamp(status.st_mtime, datetime.timezone.utc)
    return {
        "filename": os.path.basename(path),
        "size_bytes": status.st_size,
        "converted_mtime_utc": modified.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "mzml_start_timestamp": acquisition_start,
        "positive_scans": positive_scans,
        "negative_scans": negative_scans,
        "polarity": derive_polarity(positive_scans, negative_scans),
        "sha256": digest.hexdigest(),
    }


def main():
    """Build the inventory and write it as a tab-separated file."""
    arguments = parse_arguments()
    paths = select_files(arguments.source, arguments.since)
    try:
        with multiprocessing.Pool(WORKER_COUNT) as pool:
            rows = pool.map(inventory_file, paths, chunksize=1)
    except MissingStartTimeStamp as error:
        sys.exit(f"error: no startTimeStamp on the run element of {error}")
    rows.sort(key=lambda row: (row["mzml_start_timestamp"], row["filename"]))
    with open(arguments.output, "w", encoding="utf-8", newline="\n") as output:
        output.write("\t".join(COLUMNS) + "\n")
        for row in rows:
            output.write("\t".join(str(row[column]) for column in COLUMNS) + "\n")


if __name__ == "__main__":
    main()
