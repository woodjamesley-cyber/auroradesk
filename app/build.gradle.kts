import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val keystoreFile = rootProject.file("keystore/auroradesk.jks")
val localProps = Properties().apply {
    val f = rootProject.file("local.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun signingValue(prop: String, env: String, fallback: String? = null): String? =
    (project.findProperty(prop) as String?) ?: localProps.getProperty(prop) ?: System.getenv(env) ?: fallback

val storePass = signingValue("AURORA_KEYSTORE_PASSWORD", "AURORA_KEYSTORE_PASSWORD")
val keyPass = signingValue("AURORA_KEY_PASSWORD", "AURORA_KEY_PASSWORD", storePass)
val keyAliasName = signingValue("AURORA_KEY_ALIAS", "AURORA_KEY_ALIAS", "auroradesk") ?: "auroradesk"

android {
    namespace = "com.auroradesk.desktop"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.auroradesk.desktop"
        minSdk = 29
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
        buildConfigField("String", "BUILD_CHANNEL", "\"release\"")
    }

    signingConfigs {
        create("release") {
            if (keystoreFile.exists() && !storePass.isNullOrBlank()) {
                storeFile = keystoreFile
                storePassword = storePass
                keyAlias = keyAliasName
                keyPassword = keyPass
                enableV1Signing = true
                enableV2Signing = true
            }
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = if (keystoreFile.exists() && !storePass.isNullOrBlank())
                signingConfigs.getByName("release") else signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }

    packaging {
        resources.excludes += setOf("META-INF/*.kotlin_module")
    }

    lint {
        abortOnError = false
    }
}

dependencies {
    testImplementation("junit:junit:4.13.2")
}
