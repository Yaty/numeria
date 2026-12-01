# Essai sans compte : tous les jeux, rien n'est enregistré sur le serveur
# (l'état et les réglages restent dans le navigateur du visiteur).
class TrialController < ApplicationController
  allow_unauthenticated_access

  GUEST = Data.define(:id, :name, :avatar, :age)

  def catalogue
    @categories = Game.by_category
  end

  def game
    @game = Game.find(params[:slug])
    @profile = GUEST.new(id: 0, name: "Invité", avatar: "🦉", age: nil)
    @back_url = essai_path
    @back_label = "Jeux"
    @config = {
      slug: @game.slug,
      profile: @profile.to_h,
      mode: "maison",
      # le visiteur est l'adulte qui découvre : il peut choisir le niveau
      adult: true,
      state: nil, settings: {},
      apiBase: nil, storageKey: "essai-#{@game.slug}",
      exitUrl: essai_path,
      voice: nil
    }
    render "play/game", layout: "jeu"
  end
end
