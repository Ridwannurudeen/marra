buildscript {
    configurations.classpath {
        resolutionStrategy.activateDependencyLocking()
    }
}

plugins {
    kotlin("jvm") version "2.1.20"
    `java-library`
}

group = "marra"
version = "0.1.0"

repositories {
    mavenCentral()
}

kotlin {
    jvmToolchain(21)
}

dependencies {
    api("org.jetbrains.kotlinx:kotlinx-serialization-json:1.8.1")
    testImplementation("org.junit.jupiter:junit-jupiter:5.12.2")
    testImplementation("com.ibm.icu:icu4j:79.1")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher:1.12.2")
}

dependencyLocking {
    lockAllConfigurations()
}

tasks.processResources {
    from("../numbers") {
        into("marra/numbers")
    }
    from("../ts/src/counterparty-prefixes.json") {
        into("marra")
    }
}

tasks.test {
    useJUnitPlatform()
    maxHeapSize = "1g"
    testLogging {
        events("failed", "skipped")
        exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
    }
}

tasks.register("crossCheckClasspath") {
    dependsOn(tasks.testClasses)
    doLast {
        println(sourceSets.test.get().runtimeClasspath.asPath)
    }
}
