"""Append the checked theme archive to the dist branch without rewriting history."""

import subprocess
from pathlib import Path

from publish_theme_preview import publish as publish_package


def publish(archive, remote, source):
    def git(*args):
        return subprocess.check_output(['git', *args], text=True, encoding='utf8').strip()

    message = git('show', '-s', '--format=%B', source)
    message += '\n\nSource-Commit: ' + git('rev-parse', source)
    return publish_package(archive, remote, branch='dist', source_message=message)


if __name__ == '__main__':
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    parser.add_argument('remote')
    parser.add_argument('--source', default='HEAD')
    options = parser.parse_args()
    print(publish(options.archive, options.remote, options.source))
