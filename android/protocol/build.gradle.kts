plugins {
    kotlin("jvm")
    `java-library`
}

kotlin { jvmToolchain(21) }
dependencies {
    api("marra:marra-engine:0.1.0")
    testImplementation("junit:junit:4.13.2")
}
tasks.test { useJUnit() }
