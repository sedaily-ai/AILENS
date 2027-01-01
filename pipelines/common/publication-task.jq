# config/resources.env의 CMS_RELEASE_BUCKET을 두 발행 태스크에만 전달한다.
.containerDefinitions[0].environment |= (
  map(select(.name != "LENS_BUDGET_BUCKET" and .name != "PODCAST_GOOGLE_TTS_ENABLED"))
  + [{"name":"LENS_BUDGET_BUCKET","value":$bucket},{"name":"PODCAST_GOOGLE_TTS_ENABLED","value":"1"}]
)
