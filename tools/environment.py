"""Record the compiler, flags and reported host configuration."""

import platform
import subprocess
import sys
from datetime import datetime

compiler, flags = sys.argv[1:]
print(f"Run timestamp: {datetime.now().astimezone().isoformat(timespec='seconds')}")
print(f"Platform: {platform.platform()}")
print(f"Architecture: {platform.machine()}")
print(f"Compiler flags: {flags}")
print("Compiler:", flush=True)
subprocess.run([compiler, "--version"], check=True)
if platform.system() == "Darwin":
    print("Hardware:")
    profile = subprocess.check_output(
        ["/usr/sbin/system_profiler", "SPHardwareDataType"], text=True
    )
    for line in profile.splitlines():
        field = line.strip()
        if field.startswith(("Model Name:", "Model Identifier:", "Chip:",
                             "Total Number of Cores:", "Memory:")):
            print(f"  {field}")
