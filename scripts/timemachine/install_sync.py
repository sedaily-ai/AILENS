"""Run once on the generation Mac after bootstrapping the backup inventory."""
import os
import plistlib
import shutil
import subprocess
import sys
from pathlib import Path

home = Path.home()
state = home / '.local/share/lens-tm-backup'
root = Path(sys.argv[1]).resolve(strict=True)
assert root.name == 'openai cardnews' and (state / 'sync.json').exists()
shutil.copyfile(Path(__file__).with_name('sync_cards.py'), state / 'sync_cards.py')
label = 'ai.sedaily.lens.timemachine-backup'
plist = home / 'Library/LaunchAgents' / (label + '.plist')
plist.write_bytes(plistlib.dumps(dict(Label=label, StartInterval=300, RunAtLoad=True,
    ProgramArguments=[sys.executable, str(state / 'sync_cards.py'), str(root)],
    EnvironmentVariables={k: os.environ[k] for k in ('TIMEMACHINE_ASSETS_BUCKET','AWS_ACCOUNT_ID')},
    StandardOutPath=str(state / 'agent.log'), StandardErrorPath=str(state / 'error.log'))))
domain = f'gui/{os.getuid()}'
subprocess.run(['launchctl','bootout',domain+'/'+label],check=False)
subprocess.run(['launchctl','bootstrap',domain,str(plist)],check=True)
