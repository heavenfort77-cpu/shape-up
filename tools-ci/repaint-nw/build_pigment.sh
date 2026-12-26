#!/bin/bash
# Pigment Studio v0.5.0 (GPL-3.0, github.com/becool3000/PigmentStudio) built for Linux with software Vulkan; internal tool, not shipped with the game
set -e; here="$(cd "$(dirname "$0")" && pwd)"; out=$1; mkdir -p $out; w=$(mktemp -d); cd $w
git clone -q --depth 1 --branch v0.5.0 https://github.com/becool3000/PigmentStudio ps; cd ps
sed -i 's/wgpu::Backends::DX12/wgpu::Backends::VULKAN/' src/*.rs
mkdir -p vendor; curl -sSL https://static.crates.io/crates/wgpu-hal/wgpu-hal-24.0.4.crate | tar xz -C vendor; mv vendor/wgpu-hal-24.0.4 vendor/wgpu-hal
python3 - <<'P'
p='vendor/wgpu-hal/src/vulkan/adapter.rs'; s=open(p).read(); a='max_storage_buffer_binding_size: limits\n                .max_storage_buffer_range\n'; assert a in s; open(p,'w').write(s.replace(a,a[:-1]+'.max(1 << 29)\n'))
P
printf '\n[patch.crates-io]\nwgpu-hal = { path = "vendor/wgpu-hal" }\n' >> Cargo.toml
cargo rustc --release --bin pigment-studio-ink -- -C link-arg=-Wl,--unresolved-symbols=ignore-all
cp target/release/pigment-studio-ink $out/; gcc -shared -fPIC -o $out/libstub.so $here/stub.c
printf '#!/bin/bash\nD="$(cd "$(dirname "$0")" && pwd)"\nexport VK_ICD_FILENAMES=$(ls /usr/share/vulkan/icd.d/lvp_icd*.json | head -1) LD_PRELOAD=$D/libstub.so\nexec $D/pigment-studio-ink "$@"\n' > $out/pig.sh; chmod +x $out/pig.sh
