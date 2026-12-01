require "test_helper"

class TrialTest < ActionDispatch::IntegrationTest
  test "l'accueil propose d'essayer sans compte" do
    get root_path
    assert_select "a[href=?]", essai_path
  end

  test "un visiteur sans compte voit tous les jeux" do
    get essai_path
    assert_response :success
    Game.all.each { |g| assert_select "a[href=?]", essai_jeu_path(g.slug) }
  end

  test "un visiteur joue sans compte : rien n'est envoyé au serveur" do
    get essai_jeu_path("lecture-flash")
    assert_response :success
    config = JSON.parse(css_select("#jeu").first["data-config"])
    assert_nil config["apiBase"]
    assert_equal "essai-lecture-flash", config["storageKey"]
    assert_equal true, config["adult"]
    assert_equal essai_path, config["exitUrl"]
  end

  test "jeu inconnu" do
    get essai_jeu_path("inexistant")
    assert_response :not_found
  end

  test "l'essai n'ouvre pas les API des profils" do
    post api_game_attempts_path(profiles(:lea), "lecture-flash"), params: { attempts: [ { level: 1, item: "x", correct: true } ] }, as: :json
    assert_response :unauthorized
  end
end
