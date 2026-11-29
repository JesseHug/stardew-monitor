import subprocess
import tempfile
import unittest
import json
from pathlib import Path
from zipfile import ZipFile

from publish_theme_preview import git_blob_id, publish


class PublishTest(unittest.TestCase):
    def test_preserves_custom_files_across_migration_and_updates(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            remote = root / 'remote.git'
            checkout = root / 'maintainer'
            archive = root / 'theme.zip'
            def git(*args):
                return subprocess.check_output(['git', *map(str, args)], cwd=root, text=True, encoding='utf8')
            git('init', '--bare', '--initial-branch=preview', remote)
            git('clone', remote, checkout)
            def prefix(n):
                return 'assets/stardew-' + format(n, '012x')
            def entry(p):
                return f'<script src="/{p}/app/detail-route.js"></script>'
            def write(name, data):
                path = checkout / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(data.encode())
            def push_checkout():
                git('-C', checkout, 'add', '.')
                git('-C', checkout, '-c', 'user.name=test', '-c', 'user.email=test@example.invalid',
                    'commit', '-qm', 'fixture')
                git('-C', checkout, 'push', '-q', 'origin', 'HEAD:preview')
            def package(include_image):
                with ZipFile(archive, 'w') as z:
                    z.writestr('index.html', '<script type="module" src="assets/app/app-test.js"></script>')
                    z.writestr('assets/app/app-test.js', 'route')
                    if include_image:
                        z.writestr('assets/ui/image.png', 'image')
            custom = ['assets/custom/notes.txt', 'assets/stardew-personal/notes.txt', prefix(1) + '/notes.txt']
            for path in custom:
                write(path, 'preserve')
            write('index.html', entry(prefix(1)))
            write(prefix(1) + '/app/detail-route.js', 'route')
            write(prefix(1) + '/app/app-test.js', 'route')
            write(prefix(1) + '/ui/image.png', 'customized')
            write(prefix(2) + '/app/detail-route.js', 'older route')
            write(prefix(2) + '/published-files.json', json.dumps({'app/detail-route.js': git_blob_id(b'older route')}))
            push_checkout()
            package(True)
            publish(archive, str(remote))
            git('-C', checkout, 'pull', '--ff-only')
            package(False)
            sha = publish(archive, str(remote))
            self.assertEqual(sha, publish(archive, str(remote)))
            files = git('--git-dir', remote, 'ls-tree', '-r', '--name-only', sha).splitlines()
            for path in custom + [prefix(1) + '/ui/image.png', 'assets/app/app-test.js', 'assets/published-files.json']:
                self.assertIn(path, files)
            self.assertNotIn(prefix(1) + '/app/app-test.js', files)
            self.assertNotIn(prefix(2) + '/app/detail-route.js', files)
            self.assertNotIn('assets/ui/image.png', files)
            git('-C', checkout, 'pull', '--ff-only')
            write('assets/ui/image.png', 'customized')
            push_checkout()
            package(True)
            with self.assertRaisesRegex(ValueError, 'customized asset'):
                publish(archive, str(remote))


    def test_dist_keeps_legacy_custom_assets_and_appends_every_build(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            remote = root / 'remote.git'
            checkout = root / 'maintainer'
            def git(*args, cwd=root):
                return subprocess.check_output(['git', *map(str, args)], cwd=cwd, text=True).strip()
            git('init', '--bare', '--initial-branch=dist', remote)
            git('clone', remote, checkout)
            def write(name, data):
                path = checkout / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(data)
            def commit(email, msg):
                git('add', '.', cwd=checkout)
                git('-c', 'user.name=fixture', '-c', 'user.email=' + email, 'commit', '-qm', msg, cwd=checkout)
                git('push', '-q', 'origin', 'HEAD:dist', cwd=checkout)
            write('index.html', 'old')
            write('assets/app/app-old.js', 'obsolete')
            write('assets/app/home.css', 'old css')
            write('assets/ui/old.png', 'original')
            commit('41898282+github-actions[bot]@users.noreply.github.com', 'build\n\nSource-Commit: ' + 'a' * 40)
            write('assets/ui/old.png', 'custom version')
            write('assets/custom/notes.txt', 'custom file')
            commit('maintainer@example.invalid', 'custom artwork')
            parent = git('rev-parse', 'HEAD', cwd=checkout)
            archive = root / 'theme.zip'
            with ZipFile(archive, 'w') as bundle:
                bundle.writestr('index.html', 'new')
                bundle.writestr('assets/app/app-new.js', 'new')
                bundle.writestr('assets/app/home.css', 'new css')
            for _ in range(2):
                sha = publish(archive, str(remote), branch='dist', source_message='fixture build')
                def remote_git(*args):
                    return git('--git-dir', remote, *args)
                self.assertEqual(remote_git('rev-parse', sha + '^'), parent)
                self.assertEqual(remote_git('show', sha + ':assets/ui/old.png'), 'custom version')
                self.assertEqual(remote_git('show', sha + ':assets/custom/notes.txt'), 'custom file')
                self.assertNotIn('assets/app/app-old.js', remote_git('ls-tree', '-r', '--name-only', sha))
                parent = sha


if __name__ == '__main__':
    unittest.main()
