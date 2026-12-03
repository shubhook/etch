// .gitignore templates, condensed from github/gitignore (CC0), and a combiner
// that merges the chosen ones and drops duplicate patterns.

export interface GitignoreTemplate {
  id: string
  name: string
  group: 'Languages' | 'Frameworks & tools' | 'Operating systems' | 'Editors'
  body: string
}

const t = (id: string, name: string, group: GitignoreTemplate['group'], body: string): GitignoreTemplate => ({ id, name, group, body: body.trim() })

export const GITIGNORE_TEMPLATES: GitignoreTemplate[] = [
  t('node', 'Node', 'Languages', `
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*
pnpm-debug.log*
.npm
.yarn/cache
.yarn/install-state.gz
.pnp.*
*.tsbuildinfo
coverage/
.nyc_output/
dist/
build/
.cache/
.env
.env.*
!.env.example`),
  t('python', 'Python', 'Languages', `
__pycache__/
*.py[cod]
*$py.class
*.so
build/
dist/
*.egg-info/
.eggs/
.venv/
venv/
env/
.python-version
.pytest_cache/
.mypy_cache/
.ruff_cache/
.coverage
htmlcov/
.tox/
.ipynb_checkpoints/
.env`),
  t('go', 'Go', 'Languages', `
*.exe
*.exe~
*.dll
*.so
*.dylib
*.test
*.out
coverage.*
go.work
go.work.sum
vendor/
.env`),
  t('rust', 'Rust', 'Languages', `
target/
**/*.rs.bk
*.pdb`),
  t('java', 'Java', 'Languages', `
*.class
*.log
*.jar
*.war
*.ear
hs_err_pid*
replay_pid*
target/
.gradle/
build/
!gradle/wrapper/gradle-wrapper.jar
out/`),
  t('kotlin', 'Kotlin / Android', 'Languages', `
*.apk
*.aab
*.ap_
*.dex
.gradle/
build/
local.properties
captures/
.externalNativeBuild/
.cxx/
*.keystore
*.jks
google-services.json`),
  t('swift', 'Swift / Xcode', 'Languages', `
xcuserdata/
*.xcscmblueprint
*.xccheckout
DerivedData/
build/
*.ipa
*.dSYM.zip
*.dSYM
.build/
.swiftpm/
Packages/
Pods/
Carthage/Build/
fastlane/report.xml
fastlane/screenshots/`),
  t('dotnet', 'C# / .NET', 'Languages', `
bin/
obj/
*.user
*.suo
*.userprefs
.vs/
*.nupkg
*.snupkg
packages/
TestResults/
*.rsuser
appsettings.Development.json`),
  t('ruby', 'Ruby', 'Languages', `
*.gem
*.rbc
.bundle/
vendor/bundle/
log/
tmp/
coverage/
.byebug_history
.env`),
  t('php', 'PHP / Composer', 'Languages', `
vendor/
composer.phar
.phpunit.result.cache
.php-cs-fixer.cache
.env`),
  t('dart', 'Dart / Flutter', 'Languages', `
.dart_tool/
.packages
build/
.flutter-plugins
.flutter-plugins-dependencies
*.iml
.pub-cache/
.pub/`),
  t('next', 'Next.js', 'Frameworks & tools', `
.next/
out/
next-env.d.ts
.vercel
*.tsbuildinfo`),
  t('vite', 'Vite', 'Frameworks & tools', `
dist/
dist-ssr/
*.local
.vite/`),
  t('astro', 'Astro', 'Frameworks & tools', `
dist/
.astro/`),
  t('terraform', 'Terraform', 'Frameworks & tools', `
.terraform/
*.tfstate
*.tfstate.*
crash.log
crash.*.log
*.tfvars
*.tfvars.json
override.tf
override.tf.json
*_override.tf
*_override.tf.json
.terraform.tfstate.lock.info
.terraformrc
terraform.rc`),
  t('docker', 'Docker', 'Frameworks & tools', `
.docker/
docker-compose.override.yml`),
  t('unity', 'Unity', 'Frameworks & tools', `
[Ll]ibrary/
[Tt]emp/
[Oo]bj/
[Bb]uild/
[Bb]uilds/
[Ll]ogs/
[Uu]ser[Ss]ettings/
[Mm]emoryCaptures/
*.csproj
*.sln
*.pidb.meta
*.pdb.meta
*.apk
*.unitypackage`),
  t('macos', 'macOS', 'Operating systems', `
.DS_Store
.AppleDouble
.LSOverride
._*
.Spotlight-V100
.Trashes
.fseventsd
.TemporaryItems`),
  t('windows', 'Windows', 'Operating systems', `
Thumbs.db
Thumbs.db:encryptable
ehthumbs.db
Desktop.ini
$RECYCLE.BIN/
*.lnk
*.stackdump`),
  t('linux', 'Linux', 'Operating systems', `
*~
.fuse_hidden*
.directory
.Trash-*
.nfs*`),
  t('vscode', 'VS Code', 'Editors', `
.vscode/*
!.vscode/settings.json
!.vscode/tasks.json
!.vscode/launch.json
!.vscode/extensions.json
*.code-workspace
.history/`),
  t('jetbrains', 'JetBrains', 'Editors', `
.idea/
*.iml
*.iws
out/`),
  t('vim', 'Vim', 'Editors', `
[._]*.s[a-v][a-z]
[._]*.sw[a-p]
[._]s[a-rt-v][a-z]
[._]ss[a-gi-z]
[._]sw[a-p]
Session.vim
.netrwhist
tags`),
  t('sublime', 'Sublime Text', 'Editors', `
*.sublime-workspace
*.tmlanguage.cache
*.tmPreferences.cache
*.stTheme.cache`),
]

const BY_ID = new Map(GITIGNORE_TEMPLATES.map((tpl) => [tpl.id, tpl]))

/**
 * One file with a section per template. A pattern already listed by an
 * earlier section is left out, so the file has no repeats.
 */
export function buildGitignore(ids: string[], extra = ''): string {
  const seen = new Set<string>()
  const sections: string[] = []
  for (const id of ids) {
    const tpl = BY_ID.get(id)
    if (!tpl) continue
    const lines = tpl.body.split('\n').filter((l) => {
      if (seen.has(l)) return false
      seen.add(l)
      return true
    })
    if (lines.length) sections.push(`# ${tpl.name}\n${lines.join('\n')}`)
  }
  const custom = extra
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l && !seen.has(l))
  if (custom.length) sections.push(`# Project\n${custom.join('\n')}`)
  return sections.length ? `${sections.join('\n\n')}\n` : ''
}
