// Pixel Watch（Wear OS）のアプリ: 文字盤から横にスワイプして開くタイルに、よく使うアプリを並べる。
plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    // 画面の移動（Navigation 3）の行き先を、保存できる形にするため
    alias(libs.plugins.kotlin.serialization)
}

android {
    namespace = "io.github.otato.apptiles"
    // Compose の最新（BOM 2026.12）は、37.1 以上で組み立てる決まり
    compileSdk {
        version = release(37) { minorApiLevel = 2 }
    }

    defaultConfig {
        applicationId = "io.github.otato.apptiles"
        // Wear OS 3 以降。Pixel Watch はすべて入る
        minSdk = 30
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }

    signingConfigs {
        // CI でビルドした APK と PC でビルドした APK を、入れ直しなしで上書きできるように、同じ鍵にする
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            // 自分の時計に入れて使うためのアプリなので、配布用の鍵は作らず、デバッグ用の鍵で署名する
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)

    // 設定の画面
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.wear.compose.material3)
    implementation(libs.androidx.wear.compose.foundation)
    implementation(libs.androidx.wear.compose.navigation3)
    implementation(libs.androidx.navigation3.runtime)
    implementation(libs.androidx.navigation3.ui)
    implementation(libs.kotlinx.serialization.core)

    // タイル
    implementation(libs.androidx.wear.tiles)
    implementation(libs.androidx.wear.protolayout)
    implementation(libs.androidx.wear.protolayout.material3)

    // 並べるアプリの保存
    implementation(libs.androidx.datastore.preferences)
    implementation(libs.kotlinx.coroutines.android)

    // Android のモジュールでは、JUnit 4 で動く版（kotlin.test.Test が org.junit.Test になる）を名指しする
    testImplementation(kotlin("test-junit"))
    testImplementation(libs.junit)
}
