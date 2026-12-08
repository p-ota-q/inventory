import org.jetbrains.kotlin.gradle.dsl.JvmTarget

// Watch とスマホで共有する決まり（入力の種類、メッセージの形、通り道の名前）。Android に依存しない。
plugins {
    alias(libs.plugins.kotlin.jvm)
}

java {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

dependencies {
    testImplementation(kotlin("test"))
    testImplementation(libs.junit)
}
