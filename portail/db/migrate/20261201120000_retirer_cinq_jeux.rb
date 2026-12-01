# Jeux retirés du catalogue (mots collés, phrases en désordre, qui fait quoi,
# mémoire des mots, combien) : leurs états et leurs exercices envoyés n'ont plus
# de jeu. L'historique des essais est gardé.
class RetirerCinqJeux < ActiveRecord::Migration[8.1]
  SLUGS = %w[mots-colles phrases qui-fait-quoi memoire combien].freeze

  def up
    assignments = select_values("SELECT id FROM assignments WHERE game_slug IN (#{quoted})")
    if assignments.any?
      execute "UPDATE attempts SET assignment_id = NULL WHERE assignment_id IN (#{assignments.join(',')})"
      execute "DELETE FROM assignments WHERE id IN (#{assignments.join(',')})"
    end
    execute "DELETE FROM game_states WHERE game_slug IN (#{quoted})"
  end

  def down
    raise ActiveRecord::IrreversibleMigration
  end

  private

  def quoted = SLUGS.map { connection.quote(_1) }.join(",")
end
