plugins {
    id("com.android.application")
}

// La app lleva dentro la misma web que hay en la raíz del repositorio.
val copiarWeb by tasks.registering(Copy::class) {
    from(rootDir.parentFile) {
        include("index.html", "app.css", "estilo.css", "motor.js", "panel.js", "d3.min.js", "icons/**", "data/**")
    }
    into(layout.buildDirectory.dir("web/www"))
}

android {
    namespace = "es.radarvalor.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "es.radarvalor.app"
        minSdk = 24
        targetSdk = 34
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0.$versionCode"
    }

    // Clave fija para que cada versión nueva se instale encima de la anterior.
    signingConfigs {
        create("radar") {
            storeFile = file("../radar.keystore")
            storePassword = "radarvalor"
            keyAlias = "radar"
            keyPassword = "radarvalor"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("radar")
        }
    }

    sourceSets {
        getByName("main") {
            assets.srcDir(layout.buildDirectory.dir("web"))
        }
    }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

tasks.named("preBuild") { dependsOn(copiarWeb) }

dependencies {
    implementation("androidx.webkit:webkit:1.11.0")
}
