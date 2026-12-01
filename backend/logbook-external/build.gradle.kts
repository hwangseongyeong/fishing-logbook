// 외부 연동: Open-Meteo(날씨·바람·파고·수온), 국립해양조사원 조석예보(물때)
dependencies {
    implementation(project(":logbook-common"))

    api("org.springframework:spring-web")          // RestClient
    implementation("org.springframework:spring-context")
    implementation("com.fasterxml.jackson.module:jackson-module-kotlin")
    implementation("org.slf4j:slf4j-api")
}
