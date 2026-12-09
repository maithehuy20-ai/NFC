import JSZip from 'jszip';

export interface AABProjectConfig {
  appName: string;
  packageName: string;
  versionName: string;
  versionCode: number;
  appUrl: string;
  hostName: string;
}

export function generateAABProjectZip(config: AABProjectConfig): Promise<Blob> {
  const zip = new JSZip();

  const { appName, packageName, versionName, versionCode, appUrl, hostName } = config;

  // 1. Root build.gradle
  const rootBuildGradle = `// Top-level build file for Android App Bundle (AAB)
buildscript {
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath 'com.android.tools.build:gradle:8.2.2'
    }
}

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

tasks.register('clean', Delete) {
    delete rootProject.buildDir
}
`;

  // 2. settings.gradle
  const settingsGradle = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "${appName.replace(/\s+/g, '')}"
include ':app'
`;

  // 3. gradle.properties
  const gradleProperties = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.enableJetifier=true
android.nonTransitiveRClass=true
`;

  // 4. app/build.gradle
  const appBuildGradle = `plugins {
    id 'com.android.application'
}

android {
    namespace '${packageName}'
    compileSdk 34

    defaultConfig {
        applicationId "${packageName}"
        minSdk 23
        targetSdk 34
        versionCode ${versionCode}
        versionName "${versionName}"

        manifestPlaceholders = [
            hostName: "${hostName}",
            defaultUrl: "${appUrl}",
            launcherName: "${appName}",
            assetStatements: '[{ "relation": ["delegate_permission/common.handle_all_urls"], "target": { "namespace": "android_app", "package_name": "${packageName}", "sha256_cert_fingerprints": ["REPLACE_WITH_SHA256_FROM_PLAY_CONSOLE"] } }]',
            webManifestUrl: "${appUrl}/manifest.json",
            fallbackType: "customtabs",
            enableNotification: "true"
        ]
    }

    buildTypes {
        release {
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
            // To sign automatically, configure your signingConfig here:
            // signingConfig signingConfigs.release
        }
        debug {
            applicationIdSuffix ".debug"
            debuggable true
        }
    }

    compileOptions {
        sourceCompatibility JavaVersion.VERSION_17
        targetCompatibility JavaVersion.VERSION_17
    }

    bundle {
        language {
            enableSplit = false
        }
        density {
            enableSplit = true
        }
        abi {
            enableSplit = true
        }
    }
}

dependencies {
    implementation 'com.google.androidbrowserhelper:androidbrowserhelper:2.5.0'
    implementation 'androidx.appcompat:appcompat:1.6.1'
    implementation 'androidx.core:core:1.12.0'
}
`;

  // 5. app/src/main/AndroidManifest.xml
  const androidManifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Permissions required for NFC scanning & Camera License Plate verification -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.NFC" />
    <uses-feature android:name="android.hardware.nfc" android:required="false" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="\${launcherName}"
        android:roundIcon="@mipmap/ic_launcher"
        android:supportsRtl="true"
        android:theme="@style/Theme.LauncherActivity">

        <activity
            android:name="com.google.androidbrowserhelper.trusted.LauncherActivity"
            android:exported="true"
            android:label="\${launcherName}">

            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>

            <!-- Trusted Web Activity domain verification -->
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data
                    android:scheme="https"
                    android:host="\${hostName}" />
            </intent-filter>

            <!-- NFC Tag Discovery intent filters for 13.56MHz & 125KHz RFID Cards -->
            <intent-filter>
                <action android:name="android.nfc.action.NDEF_DISCOVERED" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="*/*" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.nfc.action.TAG_DISCOVERED" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.nfc.action.TECH_DISCOVERED" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>

            <meta-data
                android:name="android.nfc.action.TECH_DISCOVERED"
                android:resource="@xml/nfc_tech_filter" />
        </activity>

        <meta-data
            android:name="asset_statements"
            android:value="\${assetStatements}" />
    </application>
</manifest>
`;

  // 6. nfc_tech_filter.xml
  const nfcTechFilter = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <!-- NFC-A (ISO 14443-3A) e.g. MIFARE Classic, MIFARE Ultralight -->
    <tech-list>
        <tech>android.nfc.tech.NfcA</tech>
    </tech-list>
    <!-- NFC-B (ISO 14443-3B) -->
    <tech-list>
        <tech>android.nfc.tech.NfcB</tech>
    </tech-list>
    <!-- NFC-F (JIS 6319-4) e.g. FeliCa -->
    <tech-list>
        <tech>android.nfc.tech.NfcF</tech>
    </tech-list>
    <!-- NFC-V (ISO 15693) -->
    <tech-list>
        <tech>android.nfc.tech.NfcV</tech>
    </tech-list>
    <!-- ISO-DEP (ISO 14443-4) -->
    <tech-list>
        <tech>android.nfc.tech.IsoDep</tech>
    </tech-list>
    <!-- NDEF -->
    <tech-list>
        <tech>android.nfc.tech.Ndef</tech>
    </tech-list>
    <!-- MIFARE Classic -->
    <tech-list>
        <tech>android.nfc.tech.MifareClassic</tech>
    </tech-list>
    <!-- MIFARE Ultralight -->
    <tech-list>
        <tech>android.nfc.tech.MifareUltralight</tech>
    </tech-list>
</resources>
`;

  // 7. twa-manifest.json (Bubblewrap CLI standard)
  const twaManifest = JSON.stringify(
    {
      packageId: packageName,
      host: hostName,
      name: appName,
      launcherName: appName,
      display: 'standalone',
      themeColor: '#020617',
      navigationColor: '#020617',
      backgroundColor: '#020617',
      enableNotifications: true,
      startUrl: '/',
      iconUrl: `${appUrl}/pwa-512x512.png`,
      maskableIconUrl: `${appUrl}/pwa-512x512.png`,
      appVersionName: versionName,
      appVersionCode: versionCode,
      signing: {
        keyalias: 'android',
        keystore: './android.keystore',
      },
      generatorApp: 'bubblewrap-cli',
      webManifestUrl: `${appUrl}/manifest.json`,
      fallbackType: 'customtabs',
      features: {
        locationDelegation: { enabled: false },
        playBilling: { enabled: false },
      },
      alphaDependencies: { enabled: false },
      isChromeOSOnly: false,
      enableSiteSettingsShortcut: true,
    },
    null,
    2
  );

  // 8. assetlinks.json
  const assetlinks = JSON.stringify(
    [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: packageName,
          sha256_cert_fingerprints: [
            'LẤY_MÃ_SHA256_TỪ_MỤC_APP_INTEGRITY_TRÊN_GOOGLE_PLAY_CONSOLE',
          ],
        },
      },
    ],
    null,
    2
  );

  // 9. styles.xml
  const stylesXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.LauncherActivity" parent="Theme.AppCompat.NoActionBar">
        <item name="android:windowBackground">#020617</item>
        <item name="android:statusBarColor">#020617</item>
        <item name="android:navigationBarColor">#020617</item>
    </style>
</resources>
`;

  // 10. README Instructions
  const readme = `# HƯỚNG DẪN XUẤT VÀ NỘP FILE .AAB (ANDROID APP BUNDLE) LÊN GOOGLE PLAY STORE

Dự án này là mã nguồn Android hoàn chỉnh (Trusted Web Activity - TWA) đã cấu hình sẵn quyền NFC và Camera cho ứng dụng:
- Tên ứng dụng: ${appName}
- Package ID: ${packageName}
- URL ứng dụng: ${appUrl}
- Version: ${versionName} (Build: ${versionCode})

---

## CÁCH 1: TẢI FILE .AAB TRỰC TIẾP TỪ PWABUILDER (KHÔNG CẦN CÀI ANDROID STUDIO)
Đây là cách nhanh nhất được Google & Microsoft khuyên dùng:
1. Mở link công cụ trực tuyến:
   https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(appUrl)}
2. Bấm "Package for Store" -> Chọn "Android".
3. Điền Package ID: \`${packageName}\` -> Bấm "Generate Package".
4. Tải file nén về máy, giải nén bạn sẽ có ngay file: \`app-release.aab\` đã được ký đầy đủ!

---

## CÁCH 2: BUILD FILE .AAB BẰNG ANDROID STUDIO HOẶC DÒNG LỆNH (GRADLE)
Nếu bạn có Android Studio trên máy:
1. Mở Android Studio -> Chọn "Open" -> Chọn thư mục giải nén này.
2. Đợi Gradle đồng bộ (Sync).
3. Tạo Keystore (khóa ký):
   Vào Menu: Build -> Generate Signed Bundle / APK -> Chọn "Android App Bundle" -> Tạo keystore mới và đặt mật khẩu.
4. Chọn "release" -> Bấm Finish.
   File .AAB sẽ được tạo tại:
   \`app/build/outputs/bundle/release/app-release.aab\`

Nếu dùng Terminal / Dòng lệnh:
\`\`\`bash
# Trên Linux/macOS:
chmod +x gradlew
./gradlew bundleRelease

# Trên Windows:
gradlew.bat bundleRelease
\`\`\`

---

## CÁCH 3: DÙNG GOOGLE BUBBLEWRAP CLI
\`\`\`bash
npm install -g @bubblewrap/cli
bubblewrap init --manifest=${appUrl}/manifest.json
bubblewrap build
\`\`\`

---

## BƯỚC NỘP LÊN GOOGLE PLAY CONSOLE
1. Đăng nhập https://play.google.com/console
2. Chọn ứng dụng -> Bản phát hành (Releases) -> Sản xuất (Production) hoặc Thử nghiệm nội bộ (Internal testing).
3. Tải file \`app-release.aab\` lên.
4. Lấy mã SHA-256 (mục App Integrity) và điền vào file \`public/.well-known/assetlinks.json\` trên website để ứng dụng chạy toàn màn hình (Full-Screen) không hiển thị thanh URL trình duyệt.
`;

  // Populate ZIP structure
  zip.file('build.gradle', rootBuildGradle);
  zip.file('settings.gradle', settingsGradle);
  zip.file('gradle.properties', gradleProperties);
  zip.file('twa-manifest.json', twaManifest);
  zip.file('assetlinks.json', assetlinks);
  zip.file('README_BUILD_AAB.md', readme);

  // app module
  const appFolder = zip.folder('app');
  if (appFolder) {
    appFolder.file('build.gradle', appBuildGradle);
    appFolder.file('proguard-rules.pro', '# Proguard rules\n');

    const srcFolder = appFolder.folder('src/main');
    if (srcFolder) {
      srcFolder.file('AndroidManifest.xml', androidManifest);

      const xmlFolder = srcFolder.folder('res/xml');
      if (xmlFolder) {
        xmlFolder.file('nfc_tech_filter.xml', nfcTechFilter);
      }

      const valuesFolder = srcFolder.folder('res/values');
      if (valuesFolder) {
        valuesFolder.file('styles.xml', stylesXml);
      }
    }
  }

  return zip.generateAsync({ type: 'blob' });
}
