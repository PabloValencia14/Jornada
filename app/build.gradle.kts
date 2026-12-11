import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}
android {
    namespace = "dev.jornada"
    compileSdk = 35
    defaultConfig {
        applicationId = "dev.jornada"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
        testInstrumentationRunner = "dev.jornada.SmokeTest"
    }
    val ciStore = System.getenv("JORNADA_KEYSTORE_PATH")
    val ciStorePassword = System.getenv("JORNADA_KEYSTORE_PASSWORD")
    val ciAlias = System.getenv("JORNADA_KEY_ALIAS")
    val ciKeyPassword = System.getenv("JORNADA_KEY_PASSWORD")
    val ciSigning = listOf(ciStore, ciStorePassword, ciAlias, ciKeyPassword)
    require(ciSigning.all { it.isNullOrEmpty() } || ciSigning.none { it.isNullOrEmpty() }) {
        "Incomplete Jornada signing configuration"
    }
    val signingFile = rootProject.file("signing.properties")
    if (ciSigning.none { it.isNullOrEmpty() }) {
        signingConfigs.create("localRelease") {
            storeFile = file(ciStore!!)
            storePassword = ciStorePassword
            keyAlias = ciAlias
            keyPassword = ciKeyPassword
        }
    } else if (signingFile.exists()) {
        val props = Properties().apply { signingFile.inputStream().use { load(it) } }
        signingConfigs.create("localRelease") {
            storeFile = file(props.getProperty("storeFile"))
            storePassword = props.getProperty("storePassword")
            keyAlias = props.getProperty("keyAlias")
            keyPassword = props.getProperty("keyPassword")
        }
    }
    buildTypes {
        debug { applicationIdSuffix = ".debug"; versionNameSuffix = "-debug" }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("localRelease")
        }
    }
    buildFeatures { compose = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}
dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.09.03"))
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-core")
    implementation("androidx.compose.ui:ui-tooling-preview")
    debugImplementation("androidx.compose.ui:ui-tooling")
    testImplementation("junit:junit:4.13.2")
}
