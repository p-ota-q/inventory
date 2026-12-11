// Pixel Watch のリモコン: ダブルピンチ・手首の回転・リューズ・画面のボタンで、G2 への操作をスマホへ送る。
// 長押しかタイルで、Watch の音声入力で話した指示も送る（G2 で確かめてから Claude Code へ）。
plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "io.github.otato.g2remote.wear"
    compileSdk = 37

    defaultConfig {
        // スマホのブリッジと同じ applicationId・同じ鍵にする（Data Layer のメッセージが届く条件）
        applicationId = "io.github.otato.g2remote"
        // ジェスチャーは Wear OS 7（API 37）以降で動く。それより前の Wear OS では、画面のボタンとリューズだけになる
        minSdk = 30
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }

    signingConfigs {
        getByName("debug") {
            storeFile = rootProject.file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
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
    implementation(project(":protocol"))

    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.wear.compose.material3)
    implementation(libs.androidx.wear.compose.foundation)
    implementation(libs.androidx.wear)
    implementation(libs.androidx.wear.ongoing)
    implementation(libs.androidx.wear.input)
    implementation(libs.androidx.wear.tiles)
    implementation(libs.androidx.wear.protolayout)
    implementation(libs.androidx.concurrent.futures)
    implementation(libs.play.services.wearable)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.kotlinx.coroutines.play.services)

    testImplementation(kotlin("test"))
    testImplementation(libs.junit)
}
