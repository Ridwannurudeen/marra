pluginManagement {
    buildscript {
        repositories { google(); mavenCentral() }
        dependencies { classpath("com.android.tools:r8:9.5.33") }
    }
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

rootProject.name = "marra-android"
include(":app", ":protocol")
includeBuild("../engine/kotlin") {
    dependencySubstitution {
        substitute(module("marra:marra-engine")).using(project(":"))
    }
}
