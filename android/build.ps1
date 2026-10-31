param([string]$ToolRoot=(Join-Path $PSScriptRoot '../../android-tools'),[string]$OutputPath=(Join-Path $PSScriptRoot '../../../outputs/Remote-NMC-Sites-2.1.1.apk'))
$ErrorActionPreference='Stop'
$toolPath=[IO.Path]::GetFullPath($ToolRoot)
$jdkPath=(Get-ChildItem -LiteralPath (Join-Path $toolPath 'jdk') -Directory | Select-Object -First 1).FullName
$buildTools=(Get-ChildItem -LiteralPath (Join-Path $toolPath 'build-tools') -Directory | Select-Object -First 1).FullName
$androidJar=Join-Path $toolPath 'platform/android-35/android.jar'
$buildPath=Join-Path $PSScriptRoot '../.sites-runtime/android-build'
$signingPath=Join-Path $PSScriptRoot '../.sites-runtime/android-signing'
New-Item -ItemType Directory -Path $buildPath,$signingPath,(Join-Path $buildPath 'classes'),(Join-Path $buildPath 'dex'),([IO.Path]::GetDirectoryName([IO.Path]::GetFullPath($OutputPath))) -Force | Out-Null
$javaExe=Join-Path $jdkPath 'bin/java.exe'
$previousJavaHome=$env:JAVA_HOME
$env:JAVA_HOME=$jdkPath
$passwordFile=Join-Path $signingPath 'password.dpapi'
$keyFile=Join-Path $signingPath 'remote-sites.p12'
if(Test-Path -LiteralPath $passwordFile){$secure=Get-Content -LiteralPath $passwordFile | ConvertTo-SecureString;$env:NMC_ANDROID_SIGNING_PASSWORD=[Net.NetworkCredential]::new('',$secure).Password}
else{$env:NMC_ANDROID_SIGNING_PASSWORD=[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(36));$env:NMC_ANDROID_SIGNING_PASSWORD | ConvertTo-SecureString -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $passwordFile}
function Invoke-BuildTool([string]$Executable,[string[]]$Arguments){& $Executable @Arguments;if($LASTEXITCODE -ne 0){throw "Android build tool failed: $([IO.Path]::GetFileName($Executable))"}}
try{
 if(-not(Test-Path -LiteralPath $keyFile)){Invoke-BuildTool (Join-Path $jdkPath 'bin/keytool.exe') @('-genkeypair','-keystore',$keyFile,'-alias','remote-sites','-keyalg','RSA','-keysize','3072','-validity','10000','-storetype','PKCS12','-storepass:env','NMC_ANDROID_SIGNING_PASSWORD','-keypass:env','NMC_ANDROID_SIGNING_PASSWORD','-dname','CN=NMC Remote Sites, OU=Applications, O=NMC, C=VN')}
 Invoke-BuildTool (Join-Path $buildTools 'aapt2.exe') @('compile','--dir',(Join-Path $PSScriptRoot 'res'),'-o',(Join-Path $buildPath 'resources.zip'))
 Invoke-BuildTool (Join-Path $buildTools 'aapt2.exe') @('link','-o',(Join-Path $buildPath 'unsigned.apk'),'--manifest',(Join-Path $PSScriptRoot 'AndroidManifest.xml'),'-I',$androidJar,(Join-Path $buildPath 'resources.zip'))
 $sources=Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'src') -Recurse -Filter '*.java' | ForEach-Object FullName
 Invoke-BuildTool (Join-Path $jdkPath 'bin/javac.exe') (@('-encoding','UTF-8','-source','8','-target','8','-bootclasspath',($androidJar+';'+(Join-Path $buildTools 'core-lambda-stubs.jar')),'-d',(Join-Path $buildPath 'classes'))+$sources)
 $classes=Get-ChildItem -LiteralPath (Join-Path $buildPath 'classes') -Recurse -Filter '*.class' | ForEach-Object FullName
 Invoke-BuildTool $javaExe (@('-cp',(Join-Path $buildTools 'lib/d8.jar'),'com.android.tools.r8.D8','--min-api','26','--lib',$androidJar,'--output',(Join-Path $buildPath 'dex'))+$classes)
 Invoke-BuildTool (Join-Path $jdkPath 'bin/jar.exe') @('uf',(Join-Path $buildPath 'unsigned.apk'),'-C',(Join-Path $buildPath 'dex'),'classes.dex')
 Invoke-BuildTool (Join-Path $buildTools 'zipalign.exe') @('-f','-p','4',(Join-Path $buildPath 'unsigned.apk'),(Join-Path $buildPath 'aligned.apk'))
 Invoke-BuildTool $javaExe @('-jar',(Join-Path $buildTools 'lib/apksigner.jar'),'sign','--ks',$keyFile,'--ks-key-alias','remote-sites','--ks-pass','env:NMC_ANDROID_SIGNING_PASSWORD','--key-pass','env:NMC_ANDROID_SIGNING_PASSWORD','--out',[IO.Path]::GetFullPath($OutputPath),(Join-Path $buildPath 'aligned.apk'))
 Invoke-BuildTool $javaExe @('-jar',(Join-Path $buildTools 'lib/apksigner.jar'),'verify','--verbose','--print-certs',[IO.Path]::GetFullPath($OutputPath))
 Invoke-BuildTool (Join-Path $buildTools 'zipalign.exe') @('-c','-p','4',[IO.Path]::GetFullPath($OutputPath))
 Invoke-BuildTool (Join-Path $buildTools 'aapt.exe') @('dump','badging',[IO.Path]::GetFullPath($OutputPath))
 Write-Output ('APK: '+[IO.Path]::GetFullPath($OutputPath))
}finally{$env:JAVA_HOME=$previousJavaHome;Remove-Item Env:NMC_ANDROID_SIGNING_PASSWORD -ErrorAction SilentlyContinue}
