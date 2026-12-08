pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\.android.*")
                includeGroupByRegex("com\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google {
            content {
                includeGroupByRegex("com\\.android.*")
                includeGroupByRegex("com\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
    }
}

rootProject.name = "g2-watch-remote"

// protocol: Watch とスマホで共有する、入力の種類と送り方の決まり（Android に依存しない）
// phone: スマホのブリッジ（Watch の入力を受け取り、127.0.0.1 の HTTP で Hub アプリへ渡す）
// wear: Pixel Watch のリモコン
include(":protocol")
include(":phone")
include(":wear")
